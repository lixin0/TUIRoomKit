import TRTCCloud from 'trtc-cloud-js-sdk';
import { computed, effectScope, nextTick, readonly, ref, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';
import {
  DeviceStatus,
  useDeviceStore,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-vue3/room';
import { useI18n } from '../../base';
import { useScreenShare } from '../ScreenShare/useScreenShare';

/** Omitted = the local host; set = follow that user's screen share. */
type AnnotationTarget = { userId: string };

type HistoryPayload = boolean | { available: boolean };

type SdkWindowStatePayload = {
  focused: string;
  windows: Array<{ id: string; pageIndex: number; pageTotal: number }>;
};

type SdkStateEvent = { userId: string } & (
  | { type: 'undo-state' | 'redo-state'; payload?: HistoryPayload }
  | { type: 'unavailable'; payload?: { reason?: string } }
  | { type: 'window-state'; payload?: SdkWindowStatePayload }
);

/** The plugin reports undo / redo availability as a boolean or `{ available }`. */
function readHistoryAvailable(payload?: HistoryPayload): boolean {
  return typeof payload === 'boolean' ? payload : payload?.available === true;
}

type SdkStateHandler = (event: SdkStateEvent) => void;

type SdkPlayStateEvent = {
  userId: string;
  streamType: string;
  state: string;
};

type SdkPlayStateHandler = (event: SdkPlayStateEvent) => void;

type CloudPlugin = InstanceType<NonNullable<ReturnType<typeof TRTCCloud.getPlugin>>>;
type SdkWhiteboardUpdate = Extract<Parameters<CloudPlugin['update']>[0], { tool?: unknown; window?: unknown }>;
type WhiteboardConfig = NonNullable<SdkWhiteboardUpdate['config']>;
type WhiteboardUI = NonNullable<SdkWhiteboardUpdate['ui']>;
type WhiteboardTool = NonNullable<SdkWhiteboardUpdate['tool']>;
type WhiteboardWindow = NonNullable<SdkWhiteboardUpdate['window']>;
type ToolbarMenus = NonNullable<NonNullable<WhiteboardUI['toolBar']>['menus']>;

export type WhiteboardToolbarApps = Pick<NonNullable<ToolbarMenus['apps']>, 'board' | 'image' | 'video' | 'pdf' | 'ppt' | 'snapshot'>;

type AnnotationOption = Pick<WhiteboardUI, 'theme'>;
type WhiteboardLimitConfig = Pick<WhiteboardConfig, 'maxWindows' | 'enableEvictWindow'>;

/** `backgroundColor` is also the composite's fill, so remote viewers see it too. */
type WhiteboardOption = AnnotationOption & {
  /** Encoding of the published board stream; `bitrate` is in kbps. */
  profile?: typeof DEFAULT_BOARD_PROFILE;
  backgroundColor?: string;
  config?: WhiteboardLimitConfig;
};

type WhiteboardPluginUpdate = Pick<SdkWhiteboardUpdate, 'view' | 'ui'> & {
  tool?: Pick<WhiteboardTool, 'color' | 'lineWidth' | 'clearScope'> & {
    name?: 'pen' | 'eraserObject';
  };
  config?: WhiteboardLimitConfig & Pick<WhiteboardConfig, 'language'>;
  operation?: SdkWhiteboardUpdate['operation'];
  window?: Pick<WhiteboardWindow, 'focus' | 'remove'> & {
    add?: Pick<NonNullable<WhiteboardWindow['add']>, 'id' | 'name' | 'enablePageBar'> & {
      provider?: { type: 'image' | 'pdf' | 'ppt'; source: string | Blob };
    };
  };
};

type DrawingPermission = { option: Required<Pick<WhiteboardConfig, 'interactive'>> };

type SdkTrtc = {
  _plugins?: { get(name: string): { emitWindowState?: () => void } | undefined };
  startWhiteboard(options: { option: WhiteboardOption }): Promise<void>;
  stopScreenShare(): Promise<void>;
  startAnnotation(options?: Partial<AnnotationTarget> & { option?: AnnotationOption }): Promise<void>;
  stopAnnotation(options?: AnnotationTarget): Promise<void>;
  updateWhiteboard(options: DrawingPermission): Promise<void>;
  updateAnnotation(options: Partial<AnnotationTarget> & DrawingPermission): Promise<void>;
  updatePlugin(plugin: 'Whiteboard', options: WhiteboardPluginUpdate): Promise<unknown>;
  on(event: string, handler: SdkStateHandler | SdkPlayStateHandler): void;
  off(event: string, handler: SdkStateHandler | SdkPlayStateHandler): void;
};

type ToolbarOptions = {
  builtinToolbar?: boolean;
  toolBarApps?: WhiteboardToolbarApps;
};

type Session = (
  | { kind: 'whiteboard'; hasShareToken?: boolean; options: WhiteboardOption & ToolbarOptions }
  | { kind: 'annotation'; target?: AnnotationTarget; options: AnnotationOption & ToolbarOptions }
) & { phase: 'starting' | 'running' | 'waitingForPlayback' };

/* 'auto' rather than 'right': on PC the SDK then places it on the left, clear of the annotation toggle in the stage tile's top-right corner. */
const TOOLBAR_PLACEMENT = 'auto';
const DEFAULT_LINE_WIDTH = 8;
/** Applied when the caller passes no `profile`; a caller profile replaces it whole. */
const DEFAULT_BOARD_PROFILE = { width: 1920, height: 1080, frameRate: 15, bitrate: 3000 };

const SDK_STATE_EVENTS = ['annotation-state-changed', 'whiteboard-state-changed'];
const SDK_PLAY_STATE_EVENT = 'video-play-state-changed';

/** trtc-cloud creates `_trtc` in its constructor and drops it on destroy, so read it per call. */
function findTrtc(): SdkTrtc | null {
  const trtc = TRTCCloud.getTRTCShareInstance({})._trtc as SdkTrtc | undefined;
  return trtc?.startWhiteboard ? trtc : null;
}

function requireTrtc(): SdkTrtc {
  const trtc = findTrtc();
  if (!trtc) {
    throw new Error('[WhiteboardState] TRTC instance with the Whiteboard plugin is unavailable');
  }
  return trtc;
}

function createWhiteboardState() {
  const { screenStatus } = useDeviceStore();
  const { participantWithScreen } = useRoomParticipantStore();
  const { currentRoom, callExperimentalAPI } = useRoomStore();
  const { holder, canShare, registerBoard } = useScreenShare();
  const { language } = useI18n();
  const boardLanguage = computed(() => (language.value.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en'));

  const session = shallowRef<Session | null>(null);
  let startPromise: Promise<void> | null = null;
  let stopPromise: Promise<void> | null = null;
  let interactive = true;
  /** False until the plugin reports a step that can be undone or redone. A new stroke clears redo. */
  const canUndo = ref(false);
  const canRedo = ref(false);
  /** The first canvas bind of this board has finished, so a layout remount does not replay the cover. */
  const hasBoundView = ref(false);
  /**
   * The user whose screen share is playing here. A guest annotation needs the stream playing in a
   * view, which lands after the sharer's row turns on, so a start on the row alone fails.
   */
  const playingSharerId = ref('');
  const windowState = shallowRef<SdkWindowStatePayload | null>(null);

  const isSessionActive = computed(() => session.value !== null);
  const isWhiteboardActive = computed(() => session.value?.kind === 'whiteboard');
  const isOpening: Readonly<Ref<boolean>> = computed(() => isWhiteboardActive.value && session.value?.phase === 'starting');
  const isWhiteboardOn = computed(() => isWhiteboardActive.value && session.value?.phase === 'running');
  const isAnnotationOn = computed(() => session.value?.kind === 'annotation' && session.value.phase === 'running');

  function clearDrawingState(): void {
    canUndo.value = false;
    canRedo.value = false;
    windowState.value = null;
  }

  async function releaseShareToken(): Promise<void> {
    const board = session.value;
    if (board?.kind !== 'whiteboard' || !board.hasShareToken) return;
    board.hasShareToken = false;
    await callExperimentalAPI(JSON.stringify({ api: 'RoomModule.releaseScreenSharingToken' }));
  }

  async function resetSession(): Promise<void> {
    const current = session.value;
    const releasing = releaseShareToken();
    session.value = null;
    hasBoundView.value = false;
    clearDrawingState();
    if (current?.kind !== 'whiteboard') return;
    await releasing.catch((error: unknown) => {
      console.warn('[WhiteboardState] release share token failed:', error);
    });
  }

  async function configureWhiteboard(trtc: SdkTrtc, { builtinToolbar = true, toolBarApps }: ToolbarOptions): Promise<void> {
    await trtc.updatePlugin('Whiteboard', {
      ui: {
        toolBar: builtinToolbar
          ? { enable: true, placement: TOOLBAR_PLACEMENT, ...(toolBarApps && { menus: { apps: toolBarApps } }) }
          : { enable: false },
      },
      tool: builtinToolbar ? { lineWidth: DEFAULT_LINE_WIDTH } : { name: 'pen', lineWidth: DEFAULT_LINE_WIDTH },
      config: { language: boardLanguage.value },
    }).catch((error: unknown) => {
      console.warn('[WhiteboardState] configure whiteboard failed:', error);
    });
  }

  async function startSdkSession(request: Session): Promise<void> {
    const trtc = requireTrtc();
    const { builtinToolbar, toolBarApps, ...options } = request.options;
    if (request.kind === 'whiteboard') {
      await callExperimentalAPI(JSON.stringify({ api: 'RoomModule.requestScreenSharingToken' }));
      if (session.value !== request) return;
      request.hasShareToken = true;
      const profile = request.options.profile ?? DEFAULT_BOARD_PROFILE;
      await trtc.startWhiteboard({ option: { ...options, profile } });
    } else {
      await nextTick();
      if (session.value !== request) return;
      await trtc.startAnnotation(options.theme ? { ...request.target, option: options } : request.target);
    }
    if (session.value !== request) return;
    await configureWhiteboard(trtc, { builtinToolbar, toolBarApps });
    if (session.value !== request) return;
    session.value = { ...request, phase: 'running' };
    if (request.kind === 'whiteboard') {
      try {
        trtc._plugins?.get('Whiteboard')?.emitWindowState?.();
      } catch (error) {
        console.warn('[WhiteboardState] replay board windows failed:', error);
      }
    }
    if (!interactive) await syncDrawingPermission();
  }

  async function startSession(request: Session): Promise<void> {
    if (stopPromise) return;
    session.value = request;
    if (startPromise) await startPromise.catch(() => {});
    if (session.value !== request || stopPromise) return;
    const pending = startSdkSession(request);
    startPromise = pending;
    try {
      await pending;
    } catch (error) {
      if (session.value !== request) return;
      await resetSession();
      throw error;
    } finally {
      if (startPromise === pending) startPromise = null;
    }
  }

  const onSdkState: SdkStateHandler = (event) => {
    const current = session.value;
    const targetId = current?.kind === 'annotation' ? current.target?.userId : undefined;
    const matchesSession = current && event.userId === (targetId ?? '');
    if (event.type === 'unavailable' && event.payload?.reason === 'end') {
      if (event.userId === playingSharerId.value) playingSharerId.value = '';
      if (matchesSession && !stopPromise) void resetSession();
      return;
    }
    if (!matchesSession || current.phase === 'waitingForPlayback') return;
    if (event.type === 'undo-state') {
      canUndo.value = readHistoryAvailable(event.payload);
    } else if (event.type === 'redo-state') {
      canRedo.value = readHistoryAvailable(event.payload);
    } else if (event.type === 'window-state') {
      const { focused, windows } = event.payload ?? {};
      if (typeof focused === 'string' && Array.isArray(windows)) {
        windowState.value = {
          focused,
          windows: windows.map(({ id, pageIndex, pageTotal }) => ({ id, pageIndex, pageTotal })),
        };
      }
    }
  };

  const onPlayState: SdkPlayStateHandler = (event) => {
    if (event.streamType !== 'sub') {
      return;
    }
    // The share's last view going away stops its stream, and the SDK ends a guest annotation
    // along with it without an end event. A tile move does that on the way to the new seat, so
    // the session is put down here and picked up again once the share plays in its new view.
    if (event.state === 'PLAYING') {
      playingSharerId.value = event.userId;
    } else if (event.userId === playingSharerId.value) {
      playingSharerId.value = '';
    }
    const annotation = session.value;
    if (annotation?.kind !== 'annotation' || annotation.target?.userId !== event.userId || stopPromise) return;
    if (event.state === 'STOPPED') {
      session.value = { ...annotation, phase: 'waitingForPlayback' };
      clearDrawingState();
    } else if (event.state === 'PLAYING' && annotation.phase === 'waitingForPlayback') {
      startSession({ ...annotation, phase: 'starting' }).catch((error: unknown) => {
        console.warn('[WhiteboardState] resume guest annotation failed:', error);
      });
    }
  };

  // An annotation dies with the share it draws on, and stopScreenShare does not always relay
  // the SDK's end event, so the session follows the share itself.
  watch(
    [screenStatus, () => participantWithScreen.value?.userID],
    ([status, sharerId]) => {
      const current = session.value;
      if (current?.kind !== 'annotation' || stopPromise) return;
      const sharing = current.target ? current.target.userId === sharerId : status === DeviceStatus.On;
      if (!sharing) void resetSession();
    },
    { flush: 'sync' },
  );

  // A session started earlier keeps its language; a later switch reaches the open toolbar here.
  watch(boardLanguage, (next) => {
    if (session.value?.phase !== 'running') {
      return;
    }
    updatePlugin({ config: { language: next } }).catch((error: unknown) => {
      console.warn('[WhiteboardState] update language failed:', error);
    });
  });

  async function stopSdkSession(): Promise<void> {
    await startPromise?.catch(() => {});
    const current = session.value;
    if (current?.phase !== 'running') return;
    const trtc = requireTrtc();
    if (current.kind === 'whiteboard') {
      try {
        // Host stopWhiteboard() re-enters the SDK's screen op queue and throws; stopScreenShare()
        // runs the same teardown (stop board, unpublish the sub stream) without the reentry.
        await trtc.stopScreenShare();
      } finally {
        await releaseShareToken();
      }
    } else {
      await trtc.stopAnnotation(current.target).catch((error: unknown) => {
        console.warn('[WhiteboardState] stop annotation failed:', error);
      });
    }
  }

  function stopSession(): Promise<void> {
    if (stopPromise) return stopPromise;
    if (!session.value) return Promise.resolve();
    stopPromise = stopSdkSession().finally(() => {
      void resetSession();
      stopPromise = null;
    });
    return stopPromise;
  }

  // The TRTC instance exists once a room is entered, which is always before a screen share.
  // Leaving ends whatever session is left, since this state outlives the room.
  watch(
    () => currentRoom.value?.roomID,
    (roomID, previousRoomID, onCleanup) => {
      const trtc = roomID ? findTrtc() : null;
      SDK_STATE_EVENTS.forEach(event => trtc?.on(event, onSdkState));
      trtc?.on(SDK_PLAY_STATE_EVENT, onPlayState);
      onCleanup(() => {
        SDK_STATE_EVENTS.forEach(event => trtc?.off(event, onSdkState));
        trtc?.off(SDK_PLAY_STATE_EVENT, onPlayState);
      });
      playingSharerId.value = '';
      if (!previousRoomID) return;
      interactive = true;
      const current = session.value;
      const waitingForToken = current?.kind === 'whiteboard' && current.phase === 'starting' && !current.hasShareToken;
      if (current?.kind === 'whiteboard') current.hasShareToken = false;
      if (roomID || waitingForToken) {
        void resetSession();
      } else {
        stopSession().catch((error: unknown) => {
          console.warn('[WhiteboardState] stop whiteboard on room exit failed:', error);
        });
      }
    },
    { immediate: true, flush: 'sync' },
  );

  // The board takes the share slot from the click on. The slot ends it to make room for a
  // screen share or on a share ban; a board still starting is ended once its start settles.
  const runInSlot = registerBoard({
    active: isWhiteboardActive,
    stop: stopWhiteboard,
  });

  /**
   * Opens the local board under the share slot lock. Does nothing unless the slot is free and
   * the local user may take it, or while an annotation runs or any slot operation is in flight.
   */
  async function startWhiteboard(options: WhiteboardOption & ToolbarOptions = {}): Promise<void> {
    if (isSessionActive.value || holder.value !== 'none' || !canShare.value) {
      return;
    }
    await runInSlot(() => startSession({ kind: 'whiteboard', phase: 'starting', options }));
  }

  async function stopWhiteboard(): Promise<void> {
    if (holder.value === 'local-board') {
      await stopSession();
    }
  }

  /** Draws on the local screen share, or on the remote sharer's. */
  async function startAnnotation(options: AnnotationOption & ToolbarOptions = {}): Promise<void> {
    if (isSessionActive.value) return;
    const sharerId = holder.value === 'remote' ? participantWithScreen.value?.userID : undefined;
    if (!sharerId && holder.value !== 'local-screen') return;
    const target = sharerId ? { userId: sharerId } : undefined;
    await startSession({ kind: 'annotation', phase: 'starting', target, options });
  }

  async function stopAnnotation(): Promise<void> {
    if (session.value?.kind === 'annotation') {
      await stopSession();
    }
  }

  /** A read-only session hides its toolbar too. A guest stays read-only without leaving the session. */
  async function syncDrawingPermission(): Promise<void> {
    const current = session.value;
    if (current?.phase !== 'running') return;
    const option = { interactive };
    try {
      const trtc = requireTrtc();
      if (current.kind === 'whiteboard') {
        await trtc.updateWhiteboard({ option });
      } else {
        await trtc.updateAnnotation({ ...current.target, option });
      }
    } catch (error) {
      console.warn('[WhiteboardState] update interactive failed:', error);
    }
  }

  async function setInteractive(enable: boolean): Promise<void> {
    interactive = enable;
    await syncDrawingPermission();
  }

  async function updatePlugin(options: Pick<WhiteboardPluginUpdate, 'tool' | 'operation' | 'window' | 'config'>): Promise<void> {
    await requireTrtc().updatePlugin('Whiteboard', options);
  }

  /** Binds the canvas element. The cover lifts once it settles, even on failure, so it never sticks. */
  async function bindView(view: HTMLElement): Promise<void> {
    const board = session.value;
    if (board?.kind !== 'whiteboard' || board.phase !== 'running') return;
    try {
      await requireTrtc().updatePlugin('Whiteboard', { view });
    } finally {
      if (session.value === board) hasBoundView.value = true;
    }
  }

  return {
    state: {
      isWhiteboardOn,
      isAnnotationOn,
      isSessionActive,
      canUndo: readonly(canUndo),
      canRedo: readonly(canRedo),
      playingSharerId: readonly(playingSharerId),
      windowState: readonly(windowState),
      startWhiteboard,
      stopWhiteboard,
      startAnnotation,
      stopAnnotation,
      setInteractive,
      updatePlugin,
    },
    binding: {
      isOpening,
      isLoading: computed(() => isOpening.value || !hasBoundView.value),
      bindView,
    },
  };
}

let whiteboardState: ReturnType<typeof createWhiteboardState> | undefined;

/** Detached so the store subscriptions outlive whichever component first asked for the state. */
function getWhiteboard() {
  whiteboardState ??= effectScope(true).run(createWhiteboardState)!;
  return whiteboardState;
}

export function useWhiteboardState() {
  return getWhiteboard().state;
}

export function useWhiteboardViewBinding() {
  return getWhiteboard().binding;
}
