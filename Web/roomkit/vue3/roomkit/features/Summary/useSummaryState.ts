import { computed, ref, watch } from 'vue';
import { useRoomStore } from 'tuikit-atomicx-vue3/room';
import type { SourceLanguage } from 'tuikit-atomicx-vue3/room';
import { TUIMessageBox, TUIToast, t } from '../../base';
import { formatDurationToClock, formatTimestampToTime } from '../../utils/formatTimestamp';
import type { HistoryRoomRecord } from '../HistoryRoom/useHistoryRoomState';
import { DEFAULT_SOURCE_LANGUAGE } from '../Transcription/constants';
import {
  getASRStartErrorMessage,
  useASRState,
  useRoomAITranscriberState,
} from '../Transcription/useASRState';
import { EMPTY_SUMMARY, SUMMARY_POLL_INTERVAL_MS, pollSummary } from './requestSummary';

const LIVE_SUMMARY_POLL_INTERVAL_MS = 2 * 60 * 1000;

type SummaryView = 'notice' | 'closed';

const { currentRoom } = useRoomStore();

const {
  isTranscriptionRunning,
  transcriptionConfig,
  startTranscription,
  updateTranscription,
  stopTranscription,
} = useRoomAITranscriberState();

const isSummaryOn = computed(() => transcriptionConfig.value.enableSummary);

const summaryUsed = ref(false);
const isSummaryStarting = ref(false);
const summaryUpdatedAt = ref('');

const summaryRecord = ref<HistoryRoomRecord | null>(null);
const summary = ref({ ...EMPTY_SUMMARY });
const summaryView = ref<SummaryView>('notice');

let stopSummaryPoll: (() => void) | null = null;
let summaryPollIntervalTime = SUMMARY_POLL_INTERVAL_MS;

watch(() => currentRoom.value?.roomID, (roomID) => {
  if (!roomID) {
    return;
  }
  summaryUsed.value = false;
  summaryRecord.value = null;
  resetSummaryState();
});

watch([isSummaryOn, () => currentRoom.value?.roomID], ([on, roomID], _prev, onCleanup) => {
  if (!on || !roomID) {
    return;
  }
  stopSummaryPoll?.();
  summaryPollIntervalTime = SUMMARY_POLL_INTERVAL_MS;
  const stop = pollSummary(roomID, {
    intervalMs: () => summaryPollIntervalTime,
    onResult: (result) => {
      if (result.content) {
        summaryPollIntervalTime = LIVE_SUMMARY_POLL_INTERVAL_MS;
        summary.value = result;
        summaryUpdatedAt.value = formatTimestampToTime(Date.now(), 'HH:mm');
      }
    },
  });
  stopSummaryPoll = stop;
  onCleanup(() => {
    stop();
    if (stopSummaryPoll === stop) {
      stopSummaryPoll = null;
    }
  });
});

function resetSummaryState(): void {
  stopSummaryPoll?.();
  stopSummaryPoll = null;
  summaryPollIntervalTime = SUMMARY_POLL_INTERVAL_MS;
  isSummaryStarting.value = false;
  summary.value = { ...EMPTY_SUMMARY };
  summaryView.value = 'notice';
  summaryUpdatedAt.value = '';
}

export function clearSummaryNotice(): void {
  if (summaryRecord.value) {
    summaryRecord.value = null;
    resetSummaryState();
  }
}

export function startSummaryNotice(record: HistoryRoomRecord) {
  resetSummaryState();
  summaryRecord.value = record;
  return {
    finish: (content: string) => {
      summary.value = { finished: true, content };
    },
    fail: () => {
      summaryView.value = 'closed';
      TUIToast.error(t('Summary.FetchFailed'));
    },
    setStop: (stop: () => void) => {
      stopSummaryPoll = stop;
    },
  };
}

const SUMMARY_WEEKDAYS = ['Calendar.Sun', 'Calendar.Mon', 'Calendar.Tue', 'Calendar.Wed', 'Calendar.Thu', 'Calendar.Fri', 'Calendar.Sat'] as const;

const summaryDate = computed(() => {
  const record = summaryRecord.value;
  if (!record?.startTime) {
    return '';
  }
  const start = new Date(record.startTime);
  const dateText = t('Calendar.DateWk', {
    month: start.getMonth() + 1,
    day: start.getDate(),
    week: t(SUMMARY_WEEKDAYS[start.getDay()]),
  });
  return `${dateText} ${formatTimestampToTime(start, 'HH:mm')} – ${formatTimestampToTime(record.endTime, 'HH:mm')}`;
});

const summaryDuration = computed(() => {
  const record = summaryRecord.value;
  if (!record?.startTime) {
    return '';
  }
  return t('Summary.Duration', { time: formatDurationToClock(record.endTime - record.startTime) });
});

const summaryAttendees = computed(() => {
  const count = summaryRecord.value?.totalCount ?? 0;
  return count ? t('Summary.Attendees', { count }) : '';
});

async function startSummary(): Promise<void> {
  if (isSummaryOn.value || isSummaryStarting.value) {
    return;
  }

  const { sourceLanguage } = useASRState();
  const language = (sourceLanguage.value || DEFAULT_SOURCE_LANGUAGE) as SourceLanguage;
  const config = {
    enableTranslation: transcriptionConfig.value.enableTranslation,
    enableSummary: true,
  };
  summaryPollIntervalTime = SUMMARY_POLL_INTERVAL_MS;
  isSummaryStarting.value = true;
  try {
    if (isTranscriptionRunning.value) {
      await updateTranscription(language, config);
    } else {
      await startTranscription(language, config);
    }
    summaryUsed.value = true;
    TUIToast.success(t('Summary.On'));
  } catch (error) {
    console.error('[useSummaryState] failed to start summary:', error);
    TUIToast.error(getASRStartErrorMessage(error, t('Summary.StartFailed')));
  } finally {
    isSummaryStarting.value = false;
  }
}

async function confirmStopSummary(): Promise<void> {
  if (!isSummaryOn.value) {
    return;
  }
  const confirmed = await TUIMessageBox.danger({
    title: t('Summary.StopTitle'),
    message: t('Summary.StopContent'),
    confirmText: t('Summary.StopConfirm'),
    cancelText: t('Cancel'),
  });
  if (!confirmed || !isSummaryOn.value) {
    return;
  }

  const { asrOn, sourceLanguage } = useASRState();
  const language = (sourceLanguage.value || DEFAULT_SOURCE_LANGUAGE) as SourceLanguage;
  const config = {
    enableTranslation: transcriptionConfig.value.enableTranslation,
    enableSummary: false,
  };
  try {
    if (!asrOn.value) {
      await stopTranscription();
    } else if (isTranscriptionRunning.value) {
      await updateTranscription(language, config);
    }
    TUIToast.success(t('Summary.Off'));
  } catch (error) {
    console.error('[useSummaryState] failed to stop summary:', error);
    TUIToast.error(getASRStartErrorMessage(error, t('Summary.StopFailed')));
  }
}

export function useSummaryState() {
  return {
    isSummaryOn,
    isSummaryStarting,
    summaryUsed,
    summaryUpdatedAt,
    summaryRecord,
    summaryDate,
    summaryDuration,
    summaryAttendees,
    summary,
    summaryView,
    startSummary,
    confirmStopSummary,
  };
}
