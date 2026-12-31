/* Cursor pages and engine-ready retries are sequential. */
/* eslint-disable no-await-in-loop */
import { useEffect, useRef, useState } from 'react';
import { LoginStatus, useLoginStore, useRoomStore } from 'tuikit-atomicx-react/room';
import type { RoomInfo, RoomUser } from 'tuikit-atomicx-react/room';
import { TUIErrorCode } from '../../utils/roomError';
import type { PickedContact } from '../Participants/contactData';
import type { ScheduleOutcome, ScheduleRoomInput } from './SchedulePanel/scheduleForm';
import { bindScheduleRoomApi, scheduleRoom, updateScheduledRoom } from './scheduleActions';
import { getClassMode } from './classMode';
import type { ClassMode } from './classMode';
import type { ClassCourse } from './classTypes';

export type CourseMoreCommand = 'detail' | 'edit' | 'cancel';
export interface BookInput {
  title: string;
  start: number;
  end: number;
  attendees: PickedContact[];
  muteAll: boolean;
  classMode: ClassMode;
}

const ENGINE_READY_RETRY_DELAYS_MS = [100, 200, 400, 800, 1500];
function errorCode(error: unknown): number | undefined {
  return (error as { code?: number })?.code;
}
function isEngineNotReady(error: unknown): boolean {
  return errorCode(error) === TUIErrorCode.ERR_SDK_NOT_INITIALIZED
    || String((error as { message?: unknown })?.message ?? '').includes('not inited');
}
const wait = (ms: number) => new Promise((resolve) => {
  setTimeout(resolve, ms);
});

function toRoomInput(input: BookInput): ScheduleRoomInput {
  return {
    roomName: input.title,
    scheduledStartTime: input.start,
    scheduledEndTime: input.end,
    scheduleAttendees: input.attendees.map(user => user.userID),
    isAllMicrophoneDisabled: input.muteAll,
  };
}

export function useClassSchedule() {
  const roomState = useRoomStore();
  bindScheduleRoomApi(roomState);
  const { loginStatus, loginUserInfo } = useLoginStore();
  const [now, setNow] = useState(Date.now);
  const [loading, setLoading] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const isLoading = useRef(false);
  const selfId = loginUserInfo?.userID ?? '';
  const isReady = loginStatus === LoginStatus.LOGINED && !!selfId;
  const courses: ClassCourse[] = !isReady
    ? []
    : roomState.scheduledRoomList
      .filter(room => !!room.scheduledStartTime && !!room.scheduledEndTime && room.scheduledEndTime * 1000 > now)
      .map((room: RoomInfo): ClassCourse => ({
        roomID: room.roomID,
        title: room.roomName || room.roomID,
        start: room.scheduledStartTime ?? 0,
        end: room.scheduledEndTime ?? 0,
        teacherName: room.roomOwner?.userName || room.roomOwner?.userID || '',
        isMine: !!room.roomOwner?.userID && room.roomOwner.userID === selfId,
        status: now >= (room.scheduledStartTime ?? 0) * 1000 ? 'live' : 'idle',
        muteAll: !!room.isAllMicrophoneDisabled,
        classMode: getClassMode(room),
      }))
      .sort((a, b) => a.start - b.start);

  async function fetchPage(cursor: string) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await roomState.getScheduledRoomList({ cursor });
      } catch (error) {
        const delay = ENGINE_READY_RETRY_DELAYS_MS[attempt];
        if (delay === undefined || !isEngineNotReady(error)) throw error;
        await wait(delay);
      }
    }
  }

  async function refresh() {
    if (isLoading.current || !isReady) return;
    isLoading.current = true;
    setLoading(true);
    try {
      let cursor = '';
      let page = 0;
      do {
        ({ cursor } = await fetchPage(cursor));
        page += 1;
      } while (cursor && page < 3);
    } catch (error) {
      console.error('[Schedule] Failed to load scheduled classes:', error);
    } finally {
      isLoading.current = false;
      setLoading(false);
      setIsLoaded(true);
    }
  }

  async function fetchAttendees(roomID: string): Promise<PickedContact[]> {
    const attendees: RoomUser[] = [];
    let cursor = '';
    do {
      const page = await roomState.getScheduledAttendees({ roomID, cursor });
      attendees.push(...page.attendees);
      ({ cursor } = page);
    } while (cursor);
    return attendees.map(user => ({ userID: user.userID, userName: user.userName || user.userID }));
  }

  function book(input: BookInput): Promise<ScheduleOutcome> {
    return scheduleRoom(toRoomInput(input), { roomIDPrefix: input.classMode === 'small' ? 'edu_small_' : 'edu_1v1_' });
  }

  async function update(roomID: string, input: BookInput): Promise<ScheduleOutcome> {
    let before: string[];
    try {
      before = (await fetchAttendees(roomID)).map(user => user.userID);
    } catch (error) {
      console.error('[Schedule] Failed to load class members before update:', error);
      return { failure: 'failed' };
    }
    return updateScheduledRoom(roomID, toRoomInput(input), before);
  }

  async function cancel(roomID: string): Promise<void> {
    await roomState.cancelScheduledRoom({ roomID });
  }

  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(clock);
  }, []);
  useEffect(() => {
    if (isReady) refresh();
  }, [isReady, selfId]);

  return { now, courses, loading, isLoaded, refresh, fetchAttendees, book, update, cancel };
}
