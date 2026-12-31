import { nextTick, watch } from 'vue';
import {
  LoginEvent,
  RoomEvent as AtomicRoomEvent,
  RoomParticipantEvent,
  ParticipantRole as RoomParticipantRole,
  useDeviceStore,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-vue3/room';
import type { KickedOutOfRoomReason } from 'tuikit-atomicx-vue3/room';
import { t } from '../../../base';
import { TUIErrorCode, getRoomErrorKey } from '../../../utils/roomError';
import { createSceneMount, createScheduleMount } from './viewMount';
import { reportSceneEntry } from './report';
import { RoomKitExitReason, RoomKitScene } from '../types';
import type { MountOptions, RoomKitCreateOptions, RoomKitCredentials, RoomKitJoinOptions, RoomKitScheduleOptions, RoomSessionExit } from '../types';
import { createRoomLogin } from './login';
import { createRoomEntryState, RoomEntryStatus } from './roomEntryState';
import type { RoomEntryKind, RoomEntryState } from './roomEntryState';

const LOCAL_ROLE_TIMEOUT_MS = 5000;
const DAU_LIMIT_EXCEEDED_CODE = 72000;

interface RoomSessionOptions {
  credentials: RoomKitCredentials;
  previousCleanup: Promise<void>;
  onExit: (exit: RoomSessionExit) => void;
}

interface ActiveRoom {
  roomID: string;
  entryState: RoomEntryState;
  controller: AbortController;
  isJoined: boolean;
  isLeaving: boolean;
}

export function createRoomSession({ credentials, previousCleanup, onExit }: RoomSessionOptions) {
  const login = createRoomLogin(credentials);
  const ready = previousCleanup.catch(error => ({ error }));
  const lifetime = new AbortController();
  const inFlight = new Set<Promise<void>>();
  const sceneMount = createSceneMount();
  const scheduleMount = createScheduleMount();
  let disposal: Promise<void> | undefined;
  let activeRoom: ActiveRoom | undefined;
  let entryController = new AbortController();
  let entryTask = Promise.resolve();

  function checkLifetime(api: string): void {
    if (lifetime.signal.aborted) {
      throw new Error(`[RoomKitManager.${api}] ${t('RoomKitDeveloper.Disposed')}`);
    }
  }

  function runAfterAccountReady(api: string, operation: () => Promise<void>): Promise<void> {
    const result = ready.then((failure) => {
      checkLifetime(api);
      if (failure) {
        throw failure.error;
      }
      return operation();
    });
    inFlight.add(result);
    return result.finally(() => inFlight.delete(result));
  }

  function schedule(roomID: string, options?: RoomKitScheduleOptions): Promise<void> {
    const defaultRoomName = options?.defaultRoomName;
    return runAfterAccountReady('schedule', async () => {
      await login.ensureLoggedIn(lifetime.signal);
      checkLifetime('schedule');
      scheduleMount.mount({ roomID, defaultRoomName });
    });
  }

  function enqueueEntry(kind: RoomEntryKind, roomID: string, options: RoomKitCreateOptions): Promise<void> {
    const { container, scene = RoomKitScene.conference, ...entryOptions } = options;
    const { appendTo } = container;
    const target = typeof appendTo === 'string' ? document.querySelector<HTMLElement>(appendTo)! : appendTo;
    const mountContainer = { ...container, appendTo: target };
    const { signal } = entryController;

    function startEntry() {
      signal.throwIfAborted();
      const mount = { roomID, scene, container: mountContainer, entryState: createRoomEntryState() };
      return enterRoom(kind, mount, entryOptions, signal);
    }

    return new Promise<void>((resolve, reject) => {
      const cancel = () => reject(signal.reason);
      signal.addEventListener('abort', cancel, { once: true });
      entryTask = entryTask.then(() => {
        signal.removeEventListener('abort', cancel);
        signal.throwIfAborted();
        return runAfterAccountReady(kind, startEntry);
      }).then(resolve, reject);
    });
  }

  async function enterRoom(
    kind: RoomEntryKind,
    mount: MountOptions,
    options: Omit<RoomKitCreateOptions, 'container' | 'scene'>,
    signal: AbortSignal,
  ): Promise<void> {
    const { roomID, scene, entryState } = mount;
    const { autoOpenMicrophone, autoOpenCamera, ...roomOptions } = options;
    try {
      const room = activeRoom?.isJoined ? activeRoom : mountView(mount);
      if (!room.isJoined) {
        await nextTick();
      }
      await login.ensureLoggedIn(signal);
      signal.throwIfAborted();
      entryState.setStatus(RoomEntryStatus.UpdatingProfile);
      await login.syncUserProfile();
      signal.throwIfAborted();

      entryState.setStatus(RoomEntryStatus.JoiningRoom);
      const state = useRoomStore();
      if (kind === 'createAndJoin') {
        await state.createAndJoinRoom({ roomID, options: roomOptions });
      } else {
        await joinWithPassword(roomID, roomOptions.password, room.entryState, signal);
      }
      signal.throwIfAborted();
      if (state.currentRoom.value?.roomID !== roomID) {
        if (!room.isJoined) {
          unmountView();
        }
        return;
      }

      const joinedRoom = room.isJoined ? mountView(mount) : room;
      subscribeToKickedOutEvent(joinedRoom);
      joinedRoom.isJoined = true;
      entryState.resetEntryState();
      void reportSceneEntry(scene);
      void applyMediaPreference(joinedRoom.controller.signal, autoOpenMicrophone, autoOpenCamera);
    } catch (error) {
      const ownsView = activeRoom?.entryState === entryState;
      if (!signal.aborted) {
        showEntryError(kind, entryState.status.value, error);
      }
      if (ownsView) {
        unmountView();
      }
      if (!signal.aborted || ownsView) {
        onExit({ roomID, error });
      }
      throw error;
    }
  }

  async function joinWithPassword(roomID: string, initialPassword: string | undefined, entryState: RoomEntryState, signal: AbortSignal): Promise<void> {
    const { joinRoom } = useRoomStore();
    let password = initialPassword;
    for (;;) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await joinRoom({ roomID, password });
        return;
      } catch (error) {
        const code = (error as { code?: number })?.code;
        const incorrect = code === TUIErrorCode.ERR_WRONG_PASSWORD;
        if (!incorrect && code !== TUIErrorCode.ERR_NEED_PASSWORD) {
          throw error;
        }
        signal.throwIfAborted();
        // eslint-disable-next-line no-await-in-loop
        password = await entryState.requestPassword(incorrect);
        signal.throwIfAborted();
      }
    }
  }

  function exitRoom(action: 'leave' | 'end'): Promise<void> {
    cancelPendingEntries();
    const exiting = runAfterAccountReady(action, async () => {
      const room = activeRoom;
      if (room) {
        room.isLeaving = true;
      }
      try {
        const state = useRoomStore();
        await (action === 'end' ? state.endRoom() : state.leaveRoom());
        if (activeRoom === room) {
          unmountView();
        }
      } finally {
        if (room) {
          room.isLeaving = false;
        }
      }
    });
    entryTask = Promise.allSettled([entryTask, exiting]).then(() => undefined);
    return exiting;
  }

  function cancelPendingEntries(): void {
    entryController.abort();
    entryController = new AbortController();
    activeRoom?.entryState.cancelPassword();
  }

  function dispose(): Promise<void> {
    if (disposal) {
      return disposal;
    }
    lifetime.abort();
    cancelPendingEntries();
    unmountView();
    disposal = ready.then(async (failure) => {
      if (failure) {
        return;
      }
      await Promise.allSettled(inFlight);
      const errors: unknown[] = [];
      try {
        const state = useRoomStore();
        if (state.currentRoom.value?.roomID) {
          await state.leaveRoom().catch(error => errors.push(error));
        }
        await login.logout().catch(error => errors.push(error));
      } finally {
        scheduleMount.unmount();
      }
      if (errors.length) {
        throw new AggregateError(errors, 'Room cleanup failed. Retry destroyInstance() before creating another session.');
      }
    }).catch((error) => {
      disposal = undefined;
      throw error;
    });
    return disposal;
  }

  function mountView(options: MountOptions): ActiveRoom {
    clearActiveRoom();
    const room: ActiveRoom = {
      roomID: options.roomID,
      entryState: options.entryState,
      controller: new AbortController(),
      isJoined: false,
      isLeaving: false,
    };
    activeRoom = room;
    subscribeToRoomExitEvents(room);
    sceneMount.mount(options);
    return room;
  }

  function clearActiveRoom(): void {
    const room = activeRoom;
    activeRoom = undefined;
    room?.controller.abort();
    room?.entryState.resetEntryState();
  }

  function unmountView(): void {
    if (activeRoom) {
      clearActiveRoom();
      sceneMount.unmount();
    }
  }

  function showEntryError(kind: RoomEntryKind, status: RoomEntryStatus, error: unknown): void {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return;
    }
    let messageKey: string;
    if (status === RoomEntryStatus.LoggingIn) {
      const code = (error as { code?: number })?.code;
      const isQuotaExceeded = code === TUIErrorCode.ERR_LOGIN_QUOTA_EXCEEDED || code === DAU_LIMIT_EXCEEDED_CODE;
      messageKey = isQuotaExceeded ? 'RoomEntry.Failure.dauLimitExceeded' : 'RoomEntry.Failure.login';
    } else if (status === RoomEntryStatus.UpdatingProfile) {
      messageKey = 'RoomEntry.Failure.profile';
    } else {
      messageKey = getRoomErrorKey(error, {
        featureErrors: { [TUIErrorCode.ERR_ROOM_USER_FULL]: 'RoomEntry.Failure.roomFull' },
      });
    }
    sceneMount.notifyEnterFailed(kind, messageKey);
  }

  function handleRoomExit(room: ActiveRoom, reason: RoomKitExitReason): void {
    if (activeRoom !== room) {
      return;
    }
    cancelPendingEntries();
    unmountView();
    onExit({ roomID: room.roomID, reason });
  }

  function subscribeToRoomExitEvents(room: ActiveRoom): void {
    const { roomID } = room;
    const { signal } = room.controller;
    const onCancel = (cleanup: () => void) => signal.addEventListener('abort', cleanup, { once: true });
    const state = useRoomStore();
    const handleRoomEnded = (event?: { roomInfo?: { roomID?: string } }) => {
      const endedId = event?.roomInfo?.roomID;
      if (signal.aborted || room.isLeaving || (endedId && endedId !== roomID)) {
        return;
      }
      sceneMount.notifyRoomEnded();
      handleRoomExit(room, RoomKitExitReason.roomDismiss);
    };
    state.subscribeEvent(AtomicRoomEvent.onRoomEnded, handleRoomEnded);
    onCancel(() => state.unsubscribeEvent(AtomicRoomEvent.onRoomEnded, handleRoomEnded));
    onCancel(watch(() => state.currentRoom.value?.roomID, (nextId, previousId) => {
      // A direct room switch replaces the view on success. Only a cleared SDK room signals an exit.
      if (nextId || previousId !== roomID || room.isLeaving) {
        return;
      }
      queueMicrotask(() => {
        if (!signal.aborted && !room.isLeaving && !state.currentRoom.value?.roomID) {
          handleRoomExit(room, RoomKitExitReason.roomLeave);
        }
      });
    }));
    const loginEvents: Array<[LoginEvent, RoomKitExitReason]> = [
      [LoginEvent.onKickedOffline, RoomKitExitReason.kickedOffline],
      [LoginEvent.onLoginExpired, RoomKitExitReason.userSigExpired],
    ];
    const loginState = login.getLoginState();
    loginEvents.forEach(([event, reason]) => {
      const handleLoginLost = () => handleRoomExit(room, reason);
      loginState.subscribeEvent(event, handleLoginLost);
      onCancel(() => loginState.unsubscribeEvent(event, handleLoginLost));
    });
  }

  function subscribeToKickedOutEvent(room: ActiveRoom): void {
    const { roomID } = room;
    const { signal } = room.controller;
    const state = useRoomParticipantStore();
    const handleKickedOut = ({ roomInfo, reason }: { roomInfo?: { roomID?: string }; reason: KickedOutOfRoomReason }) => {
      if (signal.aborted || room.isLeaving) {
        return;
      }
      if (roomInfo?.roomID && roomInfo.roomID !== roomID) {
        return;
      }
      sceneMount.notifyKickedOut(reason);
      handleRoomExit(room, RoomKitExitReason.kickedOut);
    };
    state.subscribeEvent(RoomParticipantEvent.onKickedFromRoom, handleKickedOut);
    signal.addEventListener('abort', () => state.unsubscribeEvent(RoomParticipantEvent.onKickedFromRoom, handleKickedOut), { once: true });
  }

  async function applyMediaPreference(signal: AbortSignal, autoOpenMicrophone?: boolean, autoOpenCamera?: boolean) {
    if (signal.aborted || (!autoOpenMicrophone && !autoOpenCamera)) {
      return;
    }
    const { currentRoom } = useRoomStore();
    const { openLocalMicrophone, openLocalCamera } = useDeviceStore();
    const { unmuteMicrophone } = useRoomParticipantStore();
    let roleCheck: Promise<boolean> | undefined;
    const openIfAllowed = async (enabled: boolean | undefined, disabledForAll: boolean | undefined, open: () => Promise<void>) => {
      if (!enabled || signal.aborted) {
        return;
      }
      if (disabledForAll) {
        roleCheck ??= isOwnerOrAdmin(signal);
        if (!await roleCheck || signal.aborted) {
          return;
        }
      }
      await open();
    };
    const warn = (error: unknown) => console.warn('[RoomSession.mediaPreference]', error);
    await Promise.all([
      openIfAllowed(autoOpenMicrophone, currentRoom.value?.isAllMicrophoneDisabled, async () => {
        await openLocalMicrophone();
        if (!signal.aborted) {
          await unmuteMicrophone();
        }
      }).catch(warn),
      openIfAllowed(autoOpenCamera, currentRoom.value?.isAllCameraDisabled, () => openLocalCamera()).catch(warn),
    ]);
  }

  async function isOwnerOrAdmin(signal: AbortSignal): Promise<boolean> {
    const userID = login.currentUserId;
    if (userID && useRoomStore().currentRoom.value?.roomOwner?.userID === userID) {
      return true;
    }
    const { localParticipant } = useRoomParticipantStore();
    if (!localParticipant.value) {
      await new Promise<void>((resolve) => {
        const stopWatching = watch(localParticipant, participant => participant && stopWaitingForRole());
        const timeout = setTimeout(stopWaitingForRole, LOCAL_ROLE_TIMEOUT_MS);
        function stopWaitingForRole() {
          stopWatching();
          clearTimeout(timeout);
          signal.removeEventListener('abort', stopWaitingForRole);
          resolve();
        }
        signal.addEventListener('abort', stopWaitingForRole, { once: true });
      });
    }
    return localParticipant.value?.role === RoomParticipantRole.Admin;
  }

  return {
    createAndJoin: (roomID: string, options: RoomKitCreateOptions) => enqueueEntry('createAndJoin', roomID, options),
    join: (roomID: string, options: RoomKitJoinOptions) => enqueueEntry('join', roomID, options),
    schedule,
    leave: () => exitRoom('leave'),
    end: () => exitRoom('end'),
    dispose,
  };
}
