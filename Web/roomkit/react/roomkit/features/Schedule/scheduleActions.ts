import { ScheduleRoomOptionsModifyFlag, useRoomStore } from 'tuikit-atomicx-react/room';
import { TUIErrorCode } from '../../utils/roomError';
import type { ScheduleOutcome, ScheduleRoomInput } from './SchedulePanel/scheduleForm';

type ScheduleRoomApi = Pick<
  ReturnType<typeof useRoomStore>,
  'scheduleRoom' | 'updateScheduledRoom' | 'addScheduledAttendees' | 'removeScheduledAttendees'
>;

let boundRoomApi: ScheduleRoomApi | null = null;

/** Binds the room actions from a React hook so async schedule callbacks avoid calling hooks outside render. */
export function bindScheduleRoomApi(api: ScheduleRoomApi) {
  boundRoomApi = api;
}

function getRoomApi(): ScheduleRoomApi {
  return boundRoomApi ?? useRoomStore();
}

export async function scheduleRoom(
  input: ScheduleRoomInput,
  options: { roomID?: string; roomIDPrefix?: string } = {},
): Promise<ScheduleOutcome> {
  try {
    let { roomID } = options;
    if (roomID === undefined) {
      const random = crypto.getRandomValues(new Uint32Array(1))[0];
      const numericRoomID = 100_000_000 + Math.floor((random / 2 ** 32) * 900_000_000);
      roomID = (options.roomIDPrefix ?? '') + numericRoomID;
    }
    await getRoomApi().scheduleRoom({
      roomID,
      options: {
        roomName: input.roomName,
        scheduleStartTime: input.scheduledStartTime,
        scheduleEndTime: input.scheduledEndTime,
        scheduleAttendees: input.scheduleAttendees,
        password: input.password || '',
        isAllMicrophoneDisabled: !!input.isAllMicrophoneDisabled,
        isAllCameraDisabled: !!input.isAllCameraDisabled,
      },
    });
    return { roomID };
  } catch (error) {
    if ((error as { code?: number })?.code === TUIErrorCode.ERR_ROOM_ID_OCCUPIED) {
      return { failure: options.roomID === undefined ? 'id-exhausted' : 'id-occupied' };
    }
    console.error('[Schedule] Failed to schedule room:', error);
    return { failure: 'failed' };
  }
}

/** The engine only updates the name and times; attendees are diffed against `previousAttendeeIds`. */
export async function updateScheduledRoom(
  roomID: string,
  input: ScheduleRoomInput,
  previousAttendeeIds: string[],
): Promise<ScheduleOutcome> {
  const roomApi = getRoomApi();
  const added = input.scheduleAttendees.filter(userID => !previousAttendeeIds.includes(userID));
  const removed = previousAttendeeIds.filter(userID => !input.scheduleAttendees.includes(userID));
  try {
    await roomApi.updateScheduledRoom({
      modifyFlag: [
        ScheduleRoomOptionsModifyFlag.roomName,
        ScheduleRoomOptionsModifyFlag.scheduleStartTime,
        ScheduleRoomOptionsModifyFlag.scheduleEndTime,
      ],
      roomID,
      options: {
        roomName: input.roomName,
        scheduleStartTime: input.scheduledStartTime,
        scheduleEndTime: input.scheduledEndTime,
      },
    });
    if (added.length) await roomApi.addScheduledAttendees({ roomID, userIDList: added });
    if (removed.length) await roomApi.removeScheduledAttendees({ roomID, userIDList: removed });
    return { roomID };
  } catch (error) {
    console.error('[Schedule] Failed to update scheduled room:', error);
    return { failure: 'failed' };
  }
}
