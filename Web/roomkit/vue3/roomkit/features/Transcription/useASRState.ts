import { computed, ref, shallowRef, watch } from 'vue';
import {
  useAITranscriberStore,
  useRoomStore,
} from 'tuikit-atomicx-vue3/room';
import type {
  AITranscriberStoreEvent,
  ReceiveTranscriberMessageHandler,
  SourceLanguage,
  TranscriptionConfig,
} from 'tuikit-atomicx-vue3/room';
import { TUIErrorCode } from '../../utils/roomError';
import { TUIMessageBox, TUIToast, t } from '../../base';
import { formatTimestampToTime } from '../../utils/formatTimestamp';
import { DEFAULT_SOURCE_LANGUAGE } from './constants';
import type { CaptionDisplayMode } from './constants';
import { useSubtitleViewState } from './useSubtitleViewState';

export type TranscriptGap = {
  key: string;
  startTime: string;
  endTime: string;
  afterSegmentId: string;
};

type AITranscriberStateInstance = ReturnType<typeof useAITranscriberStore>;

const DEFAULT_TRANSCRIPTION_FLAG = false;
const EMPTY_TRANSCRIPTION_CONFIG = Object.freeze({
  enableTranslation: DEFAULT_TRANSCRIPTION_FLAG,
  enableSummary: DEFAULT_TRANSCRIPTION_FLAG,
});

const { currentRoom } = useRoomStore();
const activeTranscriber = shallowRef<AITranscriberStateInstance | null>(null);
const transcriberEventHandlers = new Map<AITranscriberStoreEvent, Set<ReceiveTranscriberMessageHandler>>();

watch(() => currentRoom.value?.roomID, (roomID, _prev, onCleanup) => {
  const normalizedRoomID = roomID?.trim();
  if (!normalizedRoomID) {
    activeTranscriber.value = null;
    return;
  }

  const store = useAITranscriberStore(normalizedRoomID);
  activeTranscriber.value = store;
  transcriberEventHandlers.forEach((handlers, event) => {
    handlers.forEach((handler) => {
      store.subscribeEvent?.(event, handler);
    });
  });

  onCleanup(() => {
    transcriberEventHandlers.forEach((handlers, event) => {
      handlers.forEach((handler) => {
        store.unsubscribeEvent?.(event, handler);
      });
    });
    if (activeTranscriber.value === store) {
      activeTranscriber.value = null;
    }
  });
}, { immediate: true, flush: 'sync' });

const isTranscriptionRunning = computed(() => activeTranscriber.value?.isTranscriptionRunning.value ?? false);
const transcriptionConfig = computed(
  () => activeTranscriber.value?.transcriptionConfig.value ?? EMPTY_TRANSCRIPTION_CONFIG,
);
const realtimeMessageList = computed(() => activeTranscriber.value?.realtimeMessageList.value ?? []);

const requireTranscriber = (): AITranscriberStateInstance => {
  if (!activeTranscriber.value) {
    throw new Error('No active room for AI transcriber');
  }
  return activeTranscriber.value;
};

const startTranscription = (myLanguage: SourceLanguage, config?: TranscriptionConfig) =>
  requireTranscriber().startTranscription(myLanguage, config);

const updateTranscription = (myLanguage: SourceLanguage, config?: TranscriptionConfig) =>
  requireTranscriber().updateTranscription(myLanguage, config);

const stopTranscription = () => {
  if (!activeTranscriber.value) {
    return Promise.resolve();
  }
  return activeTranscriber.value.stopTranscription();
};

const subscribeEvent = (event: AITranscriberStoreEvent, callback: ReceiveTranscriberMessageHandler) => {
  let handlers = transcriberEventHandlers.get(event);
  if (!handlers) {
    handlers = new Set();
    transcriberEventHandlers.set(event, handlers);
  }
  if (!handlers.has(callback)) {
    handlers.add(callback);
    activeTranscriber.value?.subscribeEvent?.(event, callback);
  }
};

const unsubscribeEvent = (event: AITranscriberStoreEvent, callback: ReceiveTranscriberMessageHandler) => {
  const handlers = transcriberEventHandlers.get(event);
  if (handlers) {
    handlers.delete(callback);
    if (handlers.size === 0) {
      transcriberEventHandlers.delete(event);
    }
  }
  activeTranscriber.value?.unsubscribeEvent?.(event, callback);
};

export function useRoomAITranscriberState() {
  return {
    isTranscriptionRunning,
    transcriptionConfig,
    realtimeMessageList,
    startTranscription,
    updateTranscription,
    stopTranscription,
    subscribeEvent,
    unsubscribeEvent,
  };
}

const sourceLanguage = ref(DEFAULT_SOURCE_LANGUAGE);
const asrOn = ref(false);
const asrStarted = ref(false);
const isASRStarting = ref(false);
const transcriptGaps = ref<TranscriptGap[]>([]);
let gapSeq = 0;

const {
  showTrans,
  showSourceLanguage,
  capViewOpen,
  presentCaptionHint,
  hideCaptionOverlay,
} = useSubtitleViewState();

const captionDisplayMode = computed<CaptionDisplayMode>(() => {
  if (!showTrans.value) {
    return 'source-only';
  }
  return showSourceLanguage.value ? 'bilingual' : 'translation-only';
});

const isCaptionShown = computed(() => capViewOpen.value);

const resetASRState = () => {
  sourceLanguage.value = DEFAULT_SOURCE_LANGUAGE;
  asrOn.value = false;
  asrStarted.value = false;
  isASRStarting.value = false;
  transcriptGaps.value = [];
};

export function getASRStartErrorMessage(error: unknown, fallback = t('AITools.StartFailed')): string {
  if ((error as { code?: number })?.code === TUIErrorCode.ERR_REQUIRE_PAYMENT) {
    return t('AITools.StartFailedPackageRequired');
  }
  return fallback;
}

watch(() => currentRoom.value?.roomID, resetASRState);

watch(isTranscriptionRunning, (running) => {
  if (!running && asrOn.value) {
    asrOn.value = false;
    capViewOpen.value = false;
  }
});

const stopASR = async () => {
  if (!asrOn.value) {
    return;
  }

  // The meeting summary may still own the transcription task; stopping captions then
  // only hides them instead of tearing the task the summary runs on.
  if (!transcriptionConfig.value.enableSummary) {
    try {
      await stopTranscription();
    } catch (error) {
      console.error('[useASRState] failed to stop ASR:', error);
      return;
    }
  }

  asrOn.value = false;
  capViewOpen.value = false;
  const lastMessage = realtimeMessageList.value[realtimeMessageList.value.length - 1];
  const lastGap = transcriptGaps.value[transcriptGaps.value.length - 1];
  if (lastMessage && lastGap?.afterSegmentId !== lastMessage.segmentId) {
    transcriptGaps.value.push({
      key: `gap-${gapSeq += 1}`,
      startTime: formatTimestampToTime(Date.now(), 'HH:mm:ss'),
      endTime: '',
      afterSegmentId: lastMessage.segmentId,
    });
  }
};

const confirmStopASR = async (): Promise<boolean> => {
  if (!asrOn.value) {
    return false;
  }
  const confirmed = await TUIMessageBox.danger({
    title: t('AITools.StopTranscriptionTitle'),
    message: t('AITools.StopTranscriptionContent'),
    confirmText: t('AITools.StopTranscriptionConfirm'),
    cancelText: t('Cancel'),
  });
  if (!confirmed || !asrOn.value) {
    return false;
  }
  await stopASR();
  return true;
};

const startASR = async (options?: { showCaptions?: boolean }) => {
  if (asrOn.value) {
    if (options?.showCaptions) {
      presentCaptionHint();
    }
    return;
  }
  if (isASRStarting.value) {
    return;
  }

  isASRStarting.value = true;
  try {
    const config = {
      enableTranslation: showTrans.value,
      enableSummary: transcriptionConfig.value.enableSummary,
    };
    // The summary may have started the task already; only update when the engine task is running.
    if (isTranscriptionRunning.value) {
      await updateTranscription(sourceLanguage.value as SourceLanguage, config);
    } else {
      await startTranscription(sourceLanguage.value as SourceLanguage, config);
    }
    asrOn.value = true;
    asrStarted.value = true;
    const lastGap = transcriptGaps.value[transcriptGaps.value.length - 1];
    if (lastGap && !lastGap.endTime) {
      lastGap.endTime = formatTimestampToTime(Date.now(), 'HH:mm:ss');
    }
    if (options?.showCaptions) {
      presentCaptionHint();
    }
  } catch (error) {
    console.error('[useASRState] failed to start ASR:', error);
    TUIToast.error({ message: getASRStartErrorMessage(error) });
    throw error;
  } finally {
    isASRStarting.value = false;
  }
};

const toggleLiveCaptions = () => {
  if (capViewOpen.value) {
    hideCaptionOverlay();
    return;
  }
  presentCaptionHint();
  if (!asrOn.value) {
    void startASR().catch(() => hideCaptionOverlay());
  }
};

const ensureASRStarted = () => {
  if (!asrOn.value) {
    void startASR().catch(() => undefined);
  }
};

watch([showTrans, sourceLanguage], () => {
  if (!asrOn.value || !isTranscriptionRunning.value) {
    return;
  }
  const config = {
    enableTranslation: showTrans.value,
    enableSummary: transcriptionConfig.value.enableSummary,
  };
  void updateTranscription(
    sourceLanguage.value as SourceLanguage,
    config,
  ).catch((error) => {
    console.error('[useASRState] failed to update transcription config:', error);
    TUIToast.error({ message: t('AITools.SaveSettingsFailed') });
  });
});

export function useASRState() {
  return {
    sourceLanguage,
    asrOn,
    asrStarted,
    transcriptGaps,
    captionDisplayMode,
    isCaptionShown,
    startASR,
    stopASR,
    confirmStopASR,
    toggleLiveCaptions,
    ensureASRStarted,
  };
}
