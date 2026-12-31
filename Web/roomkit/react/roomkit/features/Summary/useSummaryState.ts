import { useEffect, useSyncExternalStore } from 'react';
import { useRoomStore } from 'tuikit-atomicx-react/room';
import type { SourceLanguage } from 'tuikit-atomicx-react/room';
import { TUIMessageBox, TUIToast } from '../../base';
import { t } from '../../i18n';
import { formatDurationToClock, formatTimestampToTime } from '../../utils/formatTimestamp';
import type { HistoryRoomRecord } from '../HistoryRoom/useHistoryRoomState';
import { DEFAULT_SOURCE_LANGUAGE } from '../Transcription/constants';
import {
  getASRSnapshot,
  getASRStartErrorMessage,
  getRoomTranscriberSnapshot,
  startRoomTranscription,
  stopRoomTranscription,
  updateRoomTranscription,
  useASRState,
  useRoomAITranscriberState,
} from '../Transcription/useASRState';
import { EMPTY_SUMMARY, SUMMARY_POLL_INTERVAL_MS, pollSummary } from './requestSummary';

const LIVE_SUMMARY_POLL_INTERVAL_MS = 2 * 60 * 1000;

type SummaryView = 'notice' | 'closed';

interface SummarySnapshot {
  isSummaryStarting: boolean;
  summaryUsed: boolean;
  summaryUpdatedAt: string;
  summaryRecord: HistoryRoomRecord | null;
  summary: { content: string; finished: boolean };
  summaryView: SummaryView;
}

const initialSnapshot = (): SummarySnapshot => ({
  isSummaryStarting: false,
  summaryUsed: false,
  summaryUpdatedAt: '',
  summaryRecord: null,
  summary: { ...EMPTY_SUMMARY },
  summaryView: 'notice',
});

let snapshot = initialSnapshot();
const listeners = new Set<() => void>();
let stopSummaryPoll: (() => void) | null = null;
let summaryPollIntervalTime = SUMMARY_POLL_INTERVAL_MS;
let lastRoomID: string | undefined;
let pollKey = '';

function emit() {
  listeners.forEach(listener => listener());
}

function patch(partial: Partial<SummarySnapshot>) {
  snapshot = { ...snapshot, ...partial };
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return snapshot;
}

function resetSummaryState(): void {
  stopSummaryPoll?.();
  stopSummaryPoll = null;
  summaryPollIntervalTime = SUMMARY_POLL_INTERVAL_MS;
  patch({
    isSummaryStarting: false,
    summary: { ...EMPTY_SUMMARY },
    summaryView: 'notice',
    summaryUpdatedAt: '',
  });
}

export function setSummaryView(summaryView: SummaryView): void {
  patch({ summaryView });
}

export function clearSummaryNotice(): void {
  if (snapshot.summaryRecord) {
    patch({ summaryRecord: null });
    resetSummaryState();
  }
}

export function startSummaryNotice(record: HistoryRoomRecord) {
  resetSummaryState();
  patch({ summaryRecord: record });
  return {
    finish: (content: string) => {
      patch({ summary: { finished: true, content } });
    },
    fail: () => {
      patch({ summaryView: 'closed' });
      TUIToast.error(t('Summary.FetchFailed'));
    },
    setStop: (stop: () => void) => {
      stopSummaryPoll = stop;
    },
  };
}

const SUMMARY_WEEKDAYS = ['Calendar.Sun', 'Calendar.Mon', 'Calendar.Tue', 'Calendar.Wed', 'Calendar.Thu', 'Calendar.Fri', 'Calendar.Sat'] as const;

function summaryDateOf(record: HistoryRoomRecord | null): string {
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
}

function summaryDurationOf(record: HistoryRoomRecord | null): string {
  if (!record?.startTime) {
    return '';
  }
  return t('Summary.Duration', { time: formatDurationToClock(record.endTime - record.startTime) });
}

function summaryAttendeesOf(record: HistoryRoomRecord | null): string {
  const count = record?.totalCount ?? 0;
  return count ? t('Summary.Attendees', { count }) : '';
}

export function getSummaryUsed(): boolean {
  return snapshot.summaryUsed;
}

function syncSummaryRuntime(roomID: string | undefined, isSummaryOn: boolean) {
  if (roomID) {
    if (lastRoomID !== roomID) {
      lastRoomID = roomID;
      patch({ summaryUsed: false, summaryRecord: null });
      resetSummaryState();
    }
  } else {
    lastRoomID = roomID;
  }

  const nextKey = isSummaryOn && roomID ? roomID : '';
  if (nextKey === pollKey) {
    return;
  }
  stopSummaryPoll?.();
  stopSummaryPoll = null;
  pollKey = nextKey;
  if (!nextKey) {
    return;
  }
  summaryPollIntervalTime = SUMMARY_POLL_INTERVAL_MS;
  stopSummaryPoll = pollSummary(nextKey, {
    intervalMs: () => summaryPollIntervalTime,
    onResult: (result) => {
      if (result.content) {
        summaryPollIntervalTime = LIVE_SUMMARY_POLL_INTERVAL_MS;
        patch({
          summary: result,
          summaryUpdatedAt: formatTimestampToTime(Date.now(), 'HH:mm'),
        });
      }
    },
  });
}

async function startSummary(): Promise<void> {
  const transcriber = getRoomTranscriberSnapshot();
  const isSummaryOn = Boolean(transcriber.transcriptionConfig.enableSummary);
  if (isSummaryOn || snapshot.isSummaryStarting) {
    return;
  }
  const { sourceLanguage } = getASRSnapshot();
  const language = (sourceLanguage || DEFAULT_SOURCE_LANGUAGE) as SourceLanguage;
  const config = {
    enableTranslation: transcriber.transcriptionConfig.enableTranslation,
    enableSummary: true,
  };
  summaryPollIntervalTime = SUMMARY_POLL_INTERVAL_MS;
  patch({ isSummaryStarting: true });
  try {
    const runtime = getRoomTranscriberSnapshot();
    if (runtime.isTranscriptionRunning) {
      await updateRoomTranscription(language, config);
    } else {
      await startRoomTranscription(language, config);
    }
    patch({ summaryUsed: true });
    TUIToast.success(t('Summary.On'));
  } catch (error) {
    console.error('[useSummaryState] failed to start summary:', error);
    TUIToast.error(getASRStartErrorMessage(error, t('Summary.StartFailed')));
  } finally {
    patch({ isSummaryStarting: false });
  }
}

async function confirmStopSummary(): Promise<void> {
  const transcriber = getRoomTranscriberSnapshot();
  if (!transcriber.transcriptionConfig.enableSummary) {
    return;
  }
  const confirmed = await TUIMessageBox.danger({
    title: t('Summary.StopTitle'),
    message: t('Summary.StopContent'),
    confirmText: t('Summary.StopConfirm'),
    cancelText: t('Cancel'),
  });
  if (!confirmed || !getRoomTranscriberSnapshot().transcriptionConfig.enableSummary) {
    return;
  }
  const latest = getRoomTranscriberSnapshot();
  const { asrOn, sourceLanguage } = getASRSnapshot();
  const language = (sourceLanguage || DEFAULT_SOURCE_LANGUAGE) as SourceLanguage;
  const config = {
    enableTranslation: latest.transcriptionConfig.enableTranslation,
    enableSummary: false,
  };
  try {
    if (!asrOn) {
      await stopRoomTranscription();
    } else if (latest.isTranscriptionRunning) {
      await updateRoomTranscription(language, config);
    }
    TUIToast.success(t('Summary.Off'));
  } catch (error) {
    console.error('[useSummaryState] failed to stop summary:', error);
    TUIToast.error(getASRStartErrorMessage(error, t('Summary.StopFailed')));
  }
}

export function useSummaryState() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const { currentRoom } = useRoomStore();
  const transcriber = useRoomAITranscriberState();
  useASRState();
  const roomID = currentRoom?.roomID;
  const isSummaryOn = Boolean(transcriber.transcriptionConfig.enableSummary);

  useEffect(() => {
    syncSummaryRuntime(roomID, isSummaryOn);
  }, [isSummaryOn, roomID]);

  return {
    isSummaryOn,
    isSummaryStarting: state.isSummaryStarting,
    summaryUsed: state.summaryUsed,
    summaryUpdatedAt: state.summaryUpdatedAt,
    summaryRecord: state.summaryRecord,
    summaryDate: summaryDateOf(state.summaryRecord),
    summaryDuration: summaryDurationOf(state.summaryRecord),
    summaryAttendees: summaryAttendeesOf(state.summaryRecord),
    summary: state.summary,
    summaryView: state.summaryView,
    startSummary,
    confirmStopSummary,
  };
}
