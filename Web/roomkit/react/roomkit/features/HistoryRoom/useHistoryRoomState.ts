import { useEffect, useState, useSyncExternalStore } from 'react';
import { LoginStatus, RoomEvent } from 'tuikit-atomicx-react/room';
import type { RoomInfo } from 'tuikit-atomicx-react/room';
import { atomicState } from '../../core/atomicState';
import { i18n, t, useI18n } from '../../i18n';
import { formatDurationToClock, formatTimestampToTime } from '../../utils/formatTimestamp';
import { createIndexedDBStore } from '../../utils/indexedDB';
import { pollSummary } from '../Summary/requestSummary';
import type { SummaryResult } from '../Summary/requestSummary';
import { clearSummaryNotice, getSummaryUsed, startSummaryNotice } from '../Summary/useSummaryState';

const MAX_HISTORY_ROOM_RECORDS = 20;
const MAX_SAVED_ATTENDEES = 3;
const SUMMARY_RETENTION_MS = 24 * 60 * 60 * 1000;
const MAX_CONCURRENT_SUMMARY_REQUESTS = 3;

const historyStore = createIndexedDBStore('roomkit_meeting_history_v2', 'summaries');

export interface HistoryRoomRecord {
  id: string;
  roomID: string;
  roomName: string;
  startTime: number;
  endTime: number;
  hostName: string;
  hostAvatarUrl: string;
  attendees: string[];
  totalCount: number;
  summaryStatus: 'none' | 'generating' | 'ready';
  summaryContent?: string;
}

interface StoredHistoryRoom {
  key: string;
  scope: string;
  record: HistoryRoomRecord;
}

type CredentialsProvider = () => { sdkAppID: number } | undefined;
type SummaryListener = { onContent?: (content: string) => void; onError?: () => void };
type SummaryTask = { listeners: Set<SummaryListener>; stop?: () => void };

let historyRoomList: HistoryRoomRecord[] = [];
let credentialsProvider: CredentialsProvider | undefined;
const tasks = new Map<string, SummaryTask>();
let currentScope = '';
let initialized = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return historyRoomList;
}

function setHistoryRoomList(next: HistoryRoomRecord[]) {
  historyRoomList = next;
  emit();
}

async function loadHistoryRooms(scope: string) {
  let records: HistoryRoomRecord[] = [];
  try {
    await historyStore.transact((store) => {
      const request = store.getAll();
      request.onsuccess = () => {
        const entries: StoredHistoryRoom[] = request.result;
        records = entries
          .filter(entry => entry.scope === scope && entry.record?.id)
          .map(entry => entry.record)
          .sort((a, b) => b.startTime - a.startTime)
          .slice(0, MAX_HISTORY_ROOM_RECORDS);
        const keys = new Set(records.map(record => `${scope}:${record.id}`));
        for (const entry of entries) {
          if (!keys.has(entry.key)) {
            store.delete(entry.key);
          }
        }
      };
    });
  } catch (error) {
    console.warn('[HistoryRoom] Could not finish loading history:', error);
  }
  if (currentScope !== scope) {
    return;
  }
  setHistoryRoomList(records);
  loadPendingSummaries(scope);
}

async function saveHistoryRoom(scope: string, record: HistoryRoomRecord, removedIds: string[] = []) {
  try {
    await historyStore.transact((store) => {
      store.put({ key: `${scope}:${record.id}`, scope, record });
      for (const id of removedIds) {
        store.delete(`${scope}:${id}`);
      }
    });
  } catch (error) {
    console.warn('[HistoryRoom] Keeping meeting in memory only:', error);
  }
}

export function formatHistoryRoomDuration(
  record: Pick<HistoryRoomRecord, 'startTime' | 'endTime'>,
): string {
  const seconds = Math.max(1, Math.floor((record.endTime - record.startTime) / 1000));
  if (seconds < 60) {
    return formatDurationToClock(seconds * 1000);
  }
  return t('Schedule.DurationMinutes', { count: Math.floor(seconds / 60) });
}

export function formatHistoryRoomDate(record: Pick<HistoryRoomRecord, 'startTime'>): string {
  return new Date(record.startTime).toLocaleDateString(i18n.language, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatHistoryRoomTimeRange(
  record: Pick<HistoryRoomRecord, 'startTime' | 'endTime'>,
): string {
  return `${formatTimestampToTime(record.startTime, 'HH:mm')}–${formatTimestampToTime(record.endTime, 'HH:mm')}`;
}

export function registerHistoryRoomCredentials(provider: CredentialsProvider) {
  credentialsProvider = provider;
}

function updateRecord(id: string, patch: Partial<HistoryRoomRecord>) {
  const index = historyRoomList.findIndex(item => item.id === id);
  if (index < 0) {
    return null;
  }
  const next = { ...historyRoomList[index], ...patch };
  const list = historyRoomList.slice();
  list[index] = next;
  setHistoryRoomList(list);
  return next;
}

function loadSummary(record: HistoryRoomRecord, task: SummaryTask, immediate: boolean) {
  tasks.set(record.id, task);

  const finish = ({ content, error }: { content?: string; error?: unknown } = {}) => {
    if (tasks.get(record.id) !== task) {
      return;
    }
    tasks.delete(record.id);
    task.stop?.();
    if (error) {
      console.warn('[HistoryRoom] Failed to request summary:', error);
    } else {
      const target = updateRecord(record.id, {
        summaryStatus: content ? 'ready' : 'none',
        summaryContent: content,
      });
      if (target && currentScope) {
        void saveHistoryRoom(currentScope, target);
      }
    }
    for (const listener of task.listeners) {
      if (content) {
        listener.onContent?.(content);
      } else {
        listener.onError?.();
      }
    }
    task.listeners.clear();
  };

  const shouldContinue = () => {
    if (Date.now() - record.endTime >= SUMMARY_RETENTION_MS) {
      finish();
      return false;
    }
    return tasks.get(record.id) === task;
  };
  const onResult = (result: SummaryResult) => {
    if (result.finished) {
      finish({ content: result.content.trim() ? result.content : undefined });
    }
  };
  const onError = (error: unknown) => {
    finish({ error: error ?? new Error('Summary unavailable') });
  };

  task.stop = pollSummary(record.roomID, { immediate, shouldContinue, onResult, onError });
}

function startRecordSummaryLoader(
  record: HistoryRoomRecord,
  onContent?: (content: string) => void,
  options?: { immediate?: boolean; onError?: () => void },
) {
  const listener = { onContent, onError: options?.onError };
  const existing = tasks.get(record.id);
  const task: SummaryTask = existing ?? { listeners: new Set() };
  task.listeners.add(listener);
  if (!existing) {
    loadSummary(record, task, options?.immediate !== false);
  }
  return () => {
    task.listeners.delete(listener);
    if (!task.listeners.size && task.stop && tasks.get(record.id) === task) {
      task.stop();
      tasks.delete(record.id);
    }
  };
}

function resetHistoryState() {
  currentScope = '';
  for (const task of tasks.values()) {
    task.stop?.();
  }
  tasks.clear();
  setHistoryRoomList([]);
  clearSummaryNotice();
}

function loadPendingSummaries(scope: string) {
  const pending: HistoryRoomRecord[] = [];
  for (const record of historyRoomList) {
    if (record.summaryStatus !== 'generating') {
      continue;
    }
    if (Date.now() - record.endTime >= SUMMARY_RETENTION_MS) {
      const updated = updateRecord(record.id, { summaryStatus: 'none' });
      if (updated) {
        void saveHistoryRoom(scope, updated);
      }
    } else {
      pending.push(record);
    }
  }
  let activeCount = 0;
  const loadNext = () => {
    while (currentScope === scope && pending.length && activeCount < MAX_CONCURRENT_SUMMARY_REQUESTS) {
      const record = pending.shift()!;
      const current = historyRoomList.find(item => item.id === record.id);
      if (current?.summaryStatus === 'generating') {
        activeCount++;
        const onDone = () => {
          activeCount--;
          loadNext();
        };
        startRecordSummaryLoader(current, onDone, { onError: onDone });
      }
    }
  };
  loadNext();
}

function currentHistoryScope(): string {
  const userID = atomicState.loginUserId;
  const appId = credentialsProvider?.()?.sdkAppID;
  return atomicState.loginStatus === LoginStatus.LOGINED && appId && userID ? `${appId}:${userID}` : '';
}

function syncHistoryScope() {
  const scope = currentHistoryScope();
  if (scope === currentScope) {
    return;
  }
  resetHistoryState();
  if (!scope) {
    return;
  }
  currentScope = scope;
  void loadHistoryRooms(scope);
}

function initHistoryRoomTracking() {
  if (initialized) {
    return;
  }
  initialized = true;
  atomicState.subscribe(syncHistoryScope);
  syncHistoryScope();
  atomicState.room.subscribeEvent(RoomEvent.onRoomEnded, ({ roomInfo }: { roomInfo: RoomInfo }) => {
    saveEndedMeeting(createEndedMeetingRecord(roomInfo));
  });
}

export function createEndedMeetingRecord(room?: Partial<RoomInfo> | null): HistoryRoomRecord | null {
  if (!room?.roomID) {
    return null;
  }
  const participantList = atomicState.participant.participantList ?? [];
  const owner = room.roomOwner;
  const attendees = participantList
    .filter(member => member.userID !== owner?.userID)
    .slice(0, MAX_SAVED_ATTENDEES)
    .map(member => member.nameCard?.trim() || member.userName?.trim() || member.userID);
  const endTime = Date.now();
  const created = room.createTime || 0;
  const startTime = created > 0 ? Math.min(created < 1e12 ? created * 1000 : created, endTime) : endTime;
  return {
    id: `${room.roomID}_${startTime}`,
    roomID: room.roomID,
    roomName: room.roomName || room.roomID,
    startTime,
    endTime,
    hostName: owner?.userName?.trim() || owner?.userID || '',
    hostAvatarUrl: owner?.avatarURL || '',
    attendees,
    totalCount: Math.max(1, room.participantCount ?? 0, participantList.length, attendees.length + (owner ? 1 : 0)),
    summaryStatus: getSummaryUsed() ? 'generating' : 'none',
  };
}

export function saveEndedMeeting(record: HistoryRoomRecord | null) {
  if (!record) {
    return;
  }
  if (!currentScope || historyRoomList.some(item => item.id === record.id)) {
    return;
  }
  const sorted = [record, ...historyRoomList].sort((a, b) => b.startTime - a.startTime);
  const removed = sorted.slice(MAX_HISTORY_ROOM_RECORDS);
  setHistoryRoomList(sorted.slice(0, MAX_HISTORY_ROOM_RECORDS));
  for (const item of removed) {
    tasks.get(item.id)?.stop?.();
    tasks.delete(item.id);
  }
  void saveHistoryRoom(currentScope, record, removed.map(item => item.id));
  if (record.summaryStatus === 'generating') {
    const notice = startSummaryNotice(record);
    notice.setStop(startRecordSummaryLoader(record, notice.finish, { immediate: false, onError: notice.fail }));
  }
}

export function useHistoryRoomDetail(recordId: string) {
  const list = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const selected = list.find(item => item.id === recordId) ?? null;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (selected?.summaryStatus === 'generating') {
      return startRecordSummaryLoader(selected, undefined, { onError: () => { setFailed(true); } });
    }
    return undefined;
  }, [selected?.id, selected?.summaryStatus]);

  if (failed && selected?.summaryStatus === 'generating') {
    return { ...selected, summaryStatus: 'none' as const };
  }
  return selected;
}

export function useHistoryRoomState() {
  initHistoryRoomTracking();
  const list = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const { language } = useI18n();
  return {
    historyRoomList: list,
    language,
    createEndedMeetingRecord,
    saveEndedMeeting,
    useHistoryRoomDetail,
  };
}
