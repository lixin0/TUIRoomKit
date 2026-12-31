import { createElement, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import {
  SourceLanguage,
  useAITranscriberStore,
  useRoomStore,
} from 'tuikit-atomicx-react/room';
import type {
  AITranscriberStoreEvent,
  IAITranscriberStoreReturn,
  ReceiveTranscriberMessageHandler,
  TranscriberMessage,
  TranscriptionConfig,
} from 'tuikit-atomicx-react/room';
import { TUIMessageBox, TUIToast } from '../../base';
import { t } from '../../i18n';
import { formatTimestampToTime } from '../../utils/formatTimestamp';
import { TUIErrorCode } from '../../utils/roomError';
import { DEFAULT_SOURCE_LANGUAGE } from './constants';
import type { CaptionDisplayMode } from './constants';
import {
  getCapViewOpen,
  getShowTrans,
  hideCaptionOverlay,
  presentCaptionHint,
  setCapViewOpen,
  useSubtitleViewState,
} from './useSubtitleViewState';

export type TranscriptGap = {
  key: string;
  startTime: string;
  endTime: string;
  afterSegmentId: string;
};

const EMPTY_TRANSCRIPTION_CONFIG: TranscriptionConfig = Object.freeze({
  enableTranslation: false,
  enableSummary: false,
});
const EMPTY_MESSAGE_LIST: TranscriberMessage[] = [];

interface RoomTranscriberSnapshot {
  isTranscriptionRunning: boolean;
  transcriptionConfig: TranscriptionConfig;
  realtimeMessageList: TranscriberMessage[];
}

const EMPTY_TRANSCRIBER_SNAPSHOT: RoomTranscriberSnapshot = {
  isTranscriptionRunning: false,
  transcriptionConfig: EMPTY_TRANSCRIPTION_CONFIG,
  realtimeMessageList: EMPTY_MESSAGE_LIST,
};

let transcriberSnapshot: RoomTranscriberSnapshot = EMPTY_TRANSCRIBER_SNAPSHOT;
let activeTranscriberInstance: IAITranscriberStoreReturn | null = null;
const transcriberSnapshotListeners = new Set<() => void>();
const transcriberEventHandlers = new Map<AITranscriberStoreEvent, Set<ReceiveTranscriberMessageHandler>>();
let bridgeRoot: Root | null = null;
let bridgeRoomID = '';

function notifyTranscriberSnapshot() {
  transcriberSnapshotListeners.forEach(listener => listener());
}

function subscribeTranscriberSnapshot(listener: () => void) {
  transcriberSnapshotListeners.add(listener);
  return () => {
    transcriberSnapshotListeners.delete(listener);
  };
}

function getTranscriberSnapshot() {
  return transcriberSnapshot;
}

function subscribeTranscriberEvent(
  event: AITranscriberStoreEvent,
  callback: ReceiveTranscriberMessageHandler,
) {
  let handlers = transcriberEventHandlers.get(event);
  if (!handlers) {
    handlers = new Set();
    transcriberEventHandlers.set(event, handlers);
  }
  if (!handlers.has(callback)) {
    handlers.add(callback);
    activeTranscriberInstance?.subscribeEvent?.(event, callback);
  }
}

function unsubscribeTranscriberEvent(
  event: AITranscriberStoreEvent,
  callback: ReceiveTranscriberMessageHandler,
) {
  const handlers = transcriberEventHandlers.get(event);
  if (handlers) {
    handlers.delete(callback);
    if (handlers.size === 0) {
      transcriberEventHandlers.delete(event);
    }
  }
  activeTranscriberInstance?.unsubscribeEvent?.(event, callback);
}

function RoomTranscriberBridge({ roomID }: { roomID: string }) {
  const store = useAITranscriberStore(roomID);
  const storeRef = useRef(store);
  storeRef.current = store;

  useLayoutEffect(() => {
    const current = storeRef.current;
    activeTranscriberInstance = current;
    transcriberEventHandlers.forEach((handlers, event) => {
      handlers.forEach((handler) => {
        current.subscribeEvent?.(event, handler);
      });
    });
    return () => {
      transcriberEventHandlers.forEach((handlers, event) => {
        handlers.forEach((handler) => {
          current.unsubscribeEvent?.(event, handler);
        });
      });
      if (activeTranscriberInstance === current) {
        activeTranscriberInstance = null;
      }
      transcriberSnapshot = EMPTY_TRANSCRIBER_SNAPSHOT;
      notifyTranscriberSnapshot();
    };
  }, [roomID]);

  useLayoutEffect(() => {
    activeTranscriberInstance = store;
    transcriberSnapshot = {
      isTranscriptionRunning: store.isTranscriptionRunning,
      transcriptionConfig: store.transcriptionConfig ?? EMPTY_TRANSCRIPTION_CONFIG,
      realtimeMessageList: store.realtimeMessageList,
    };
    notifyTranscriberSnapshot();
  }, [store.isTranscriptionRunning, store.transcriptionConfig, store.realtimeMessageList, store]);

  return null;
}

function syncRoomTranscriberBridge(roomID: string | undefined) {
  const normalized = roomID?.trim() ?? '';
  if (normalized === bridgeRoomID) {
    return;
  }
  bridgeRoomID = normalized;
  if (!normalized) {
    if (bridgeRoot) {
      bridgeRoot.unmount();
      bridgeRoot = null;
    }
    activeTranscriberInstance = null;
    transcriberSnapshot = EMPTY_TRANSCRIBER_SNAPSHOT;
    notifyTranscriberSnapshot();
    return;
  }
  if (typeof document === 'undefined') {
    return;
  }
  if (!bridgeRoot) {
    bridgeRoot = createRoot(document.createElement('div'));
  }
  bridgeRoot.render(createElement(RoomTranscriberBridge, { key: normalized, roomID: normalized }));
}

function requireTranscriber(): IAITranscriberStoreReturn {
  if (!activeTranscriberInstance) {
    throw new Error('No active room for AI transcriber');
  }
  return activeTranscriberInstance;
}

export function startRoomTranscription(myLanguage: SourceLanguage, config?: TranscriptionConfig) {
  return requireTranscriber().startTranscription(myLanguage, config);
}

export function updateRoomTranscription(myLanguage: SourceLanguage, config?: TranscriptionConfig) {
  return requireTranscriber().updateTranscription(myLanguage, config);
}

export function stopRoomTranscription() {
  if (!activeTranscriberInstance) {
    return Promise.resolve();
  }
  return activeTranscriberInstance.stopTranscription();
}

export function useRoomAITranscriberState() {
  const { currentRoom } = useRoomStore();
  const roomID = currentRoom?.roomID;
  const snapshot = useSyncExternalStore(
    subscribeTranscriberSnapshot,
    getTranscriberSnapshot,
    getTranscriberSnapshot,
  );

  useEffect(() => {
    syncRoomTranscriberBridge(roomID);
  }, [roomID]);

  return {
    isTranscriptionRunning: snapshot.isTranscriptionRunning,
    transcriptionConfig: snapshot.transcriptionConfig,
    realtimeMessageList: snapshot.realtimeMessageList,
    startTranscription: startRoomTranscription,
    updateTranscription: updateRoomTranscription,
    stopTranscription: stopRoomTranscription,
    subscribeEvent: subscribeTranscriberEvent,
    unsubscribeEvent: unsubscribeTranscriberEvent,
  };
}

interface ASRState {
  sourceLanguage: string;
  asrOn: boolean;
  asrStarted: boolean;
  isASRStarting: boolean;
  transcriptGaps: TranscriptGap[];
}

const initialASRState = (): ASRState => ({
  sourceLanguage: DEFAULT_SOURCE_LANGUAGE,
  asrOn: false,
  asrStarted: false,
  isASRStarting: false,
  transcriptGaps: [],
});

let asr = initialASRState();
let gapSeq = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach(listener => listener());
}

function patch(partial: Partial<ASRState>) {
  asr = { ...asr, ...partial };
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return asr;
}

export function getASRSnapshot() {
  return asr;
}

export function getRoomTranscriberSnapshot() {
  return transcriberSnapshot;
}

function resetASRState() {
  asr = initialASRState();
  emit();
}

export const getASRStartErrorMessage = (error: unknown, fallback = t('AITools.StartFailed')) => {
  if ((error as { code?: number })?.code === TUIErrorCode.ERR_REQUIRE_PAYMENT) {
    return t('AITools.StartFailedPackageRequired');
  }
  return fallback;
};

let asrRoomSeen = false;
let asrRoomID: string | undefined;

function syncAsrRoom(roomID: string | undefined) {
  if (!asrRoomSeen) {
    asrRoomSeen = true;
    asrRoomID = roomID;
    resetASRState();
    return;
  }
  if (roomID === asrRoomID) {
    return;
  }
  asrRoomID = roomID;
  resetASRState();
}

export function setSourceLanguage(sourceLanguage: string) {
  patch({ sourceLanguage });
}

export async function stopASR() {
  if (!asr.asrOn) {
    return;
  }

  // The meeting summary may still own the transcription task; stopping captions then
  // only hides them instead of tearing the task the summary runs on.
  if (!transcriberSnapshot.transcriptionConfig.enableSummary) {
    try {
      await stopRoomTranscription();
    } catch (error) {
      console.error('[useASRState] failed to stop ASR:', error);
      return;
    }
  }

  patch({ asrOn: false });
  setCapViewOpen(false);
  const lastMessage = transcriberSnapshot.realtimeMessageList[transcriberSnapshot.realtimeMessageList.length - 1];
  const lastGap = asr.transcriptGaps[asr.transcriptGaps.length - 1];
  if (lastMessage && lastGap?.afterSegmentId !== lastMessage.segmentId) {
    patch({
      transcriptGaps: [
        ...asr.transcriptGaps,
        {
          key: `gap-${gapSeq += 1}`,
          startTime: formatTimestampToTime(Date.now(), 'HH:mm:ss'),
          endTime: '',
          afterSegmentId: lastMessage.segmentId,
        },
      ],
    });
  }
}

export async function confirmStopASR(): Promise<boolean> {
  if (!asr.asrOn) {
    return false;
  }
  const confirmed = await TUIMessageBox.danger({
    title: t('AITools.StopTranscriptionTitle'),
    message: t('AITools.StopTranscriptionContent'),
    confirmText: t('AITools.StopTranscriptionConfirm'),
    cancelText: t('Cancel'),
  });
  if (!confirmed || !asr.asrOn) {
    return false;
  }
  await stopASR();
  return true;
}

export async function startASR(options?: { showCaptions?: boolean }) {
  if (asr.asrOn) {
    if (options?.showCaptions) {
      presentCaptionHint();
    }
    return;
  }
  if (asr.isASRStarting) {
    return;
  }

  patch({ isASRStarting: true });
  try {
    const config = {
      enableTranslation: getShowTrans(),
      enableSummary: transcriberSnapshot.transcriptionConfig.enableSummary,
    };
    // The summary may have started the task already; only update when the engine task is running.
    if (transcriberSnapshot.isTranscriptionRunning) {
      await updateRoomTranscription(asr.sourceLanguage as SourceLanguage, config);
    } else {
      await startRoomTranscription(asr.sourceLanguage as SourceLanguage, config);
    }
    const lastGap = asr.transcriptGaps[asr.transcriptGaps.length - 1];
    const nextGaps = lastGap && !lastGap.endTime
      ? asr.transcriptGaps.map((gap, index) => (
        index === asr.transcriptGaps.length - 1
          ? { ...gap, endTime: formatTimestampToTime(Date.now(), 'HH:mm:ss') }
          : gap
      ))
      : asr.transcriptGaps;
    patch({ asrOn: true, asrStarted: true, transcriptGaps: nextGaps });
    if (options?.showCaptions) {
      presentCaptionHint();
    }
  } catch (error) {
    console.error('[useASRState] failed to start ASR:', error);
    TUIToast.error({ message: getASRStartErrorMessage(error) });
    throw error;
  } finally {
    patch({ isASRStarting: false });
  }
}

export function toggleLiveCaptions() {
  if (getCapViewOpen()) {
    hideCaptionOverlay();
    return;
  }
  presentCaptionHint();
  if (!asr.asrOn) {
    void startASR().catch(() => hideCaptionOverlay());
  }
}

export function ensureASRStarted() {
  if (!asr.asrOn) {
    void startASR().catch(() => undefined);
  }
}

export function updateASRTranscriptionConfig(showTrans: boolean) {
  if (!asr.asrOn || !transcriberSnapshot.isTranscriptionRunning) {
    return;
  }
  const config = {
    enableTranslation: showTrans,
    enableSummary: transcriberSnapshot.transcriptionConfig.enableSummary,
  };
  void updateRoomTranscription(
    asr.sourceLanguage as SourceLanguage,
    config,
  ).catch((error) => {
    console.error('[useASRState] failed to update transcription config:', error);
    TUIToast.error({ message: t('AITools.SaveSettingsFailed') });
  });
}

export function useASRState() {
  const view = useSubtitleViewState();
  const transcriber = useRoomAITranscriberState();
  const { currentRoom } = useRoomStore();
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const roomID = currentRoom?.roomID;
  useEffect(() => {
    syncAsrRoom(roomID);
  }, [roomID]);

  useEffect(() => {
    if (!transcriber.isTranscriptionRunning && getSnapshot().asrOn) {
      patch({ asrOn: false });
      setCapViewOpen(false);
    }
  }, [transcriber.isTranscriptionRunning]);

  useEffect(() => {
    updateASRTranscriptionConfig(view.showTrans);
  }, [view.showTrans, snapshot.sourceLanguage]);

  const captionDisplayMode: CaptionDisplayMode = !view.showTrans
    ? 'source-only'
    : view.showSourceLanguage ? 'bilingual' : 'translation-only';
  const isCaptionShown = view.capViewOpen;

  return {
    sourceLanguage: snapshot.sourceLanguage,
    asrOn: snapshot.asrOn,
    asrStarted: snapshot.asrStarted,
    transcriptGaps: snapshot.transcriptGaps,
    captionDisplayMode,
    isCaptionShown,
    startASR,
    stopASR,
    confirmStopASR,
    toggleLiveCaptions,
    ensureASRStarted,
    setSourceLanguage,
  };
}
