import { useRoomStore } from 'tuikit-atomicx-vue3/room';

export const SUMMARY_POLL_INTERVAL_MS = 10000;
export const EMPTY_SUMMARY = { content: '', finished: false };

export type SummaryResult = { content: string; finished: boolean };

export interface SummaryPollOptions {
  immediate?: boolean;
  intervalMs?: number | (() => number);
  shouldContinue?: () => boolean;
  onResult: (result: SummaryResult) => void;
  onError?: (error: unknown) => void;
}

const AI_SUMMARY_API = 'RoomListModule.requestAISummary';
const SUMMARY_IGNORED_ERROR_CODES = [-1009, -1006, 100004, 100012];

export async function requestAISummary(roomID: string): Promise<SummaryResult> {
  const { callExperimentalAPI } = useRoomStore();
  const payload = {
    api: AI_SUMMARY_API,
    params: { roomID },
  };
  let raw: string;
  try {
    raw = await callExperimentalAPI(JSON.stringify(payload));
  } catch (error) {
    const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
    const text = String(message ?? error);
    if (SUMMARY_IGNORED_ERROR_CODES.some(ignored => code === ignored || text.includes(String(ignored)))) {
      return { ...EMPTY_SUMMARY };
    }
    throw error;
  }
  const result = raw ? JSON.parse(raw) : null;
  return {
    content: typeof result?.content === 'string' ? result.content : '',
    finished: result?.finished === true,
  };
}

export function pollSummary(roomID: string, options: SummaryPollOptions): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
  };

  function schedule() {
    const ms = typeof options.intervalMs === 'function'
      ? options.intervalMs()
      : (options.intervalMs ?? SUMMARY_POLL_INTERVAL_MS);
    timer = setTimeout(run, ms);
  }

  async function poll() {
    if (stopped || options.shouldContinue?.() === false) {
      return;
    }
    const result = await requestAISummary(roomID).catch((error) => {
      if (!stopped) {
        if (options.onError) {
          options.onError(error);
        } else {
          console.error('[requestSummary] Failed to request summary:', error);
        }
      }
    });
    if (!stopped && result) {
      await options.onResult(result);
    }
    if (!stopped) {
      schedule();
    }
  }

  function run() {
    void poll().catch(error => console.error('[requestSummary] Failed to process summary:', error));
  }

  if (roomID) {
    if (options.immediate) {
      run();
    } else {
      schedule();
    }
  }
  return stop;
}
