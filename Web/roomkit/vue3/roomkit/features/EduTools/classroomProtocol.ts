import { useRoomStore } from 'tuikit-atomicx-vue3/room';
import type { RoomParticipant } from 'tuikit-atomicx-vue3/room';
import { TUIToast, t } from '../../base';
import { EDU_CLASS_EVENT_ID, sendNotice } from '../Chat/customMessage';
import { writeParticipantMetaData } from '../Participants/participantMetaData';

/**
 * Classroom state kept on participant metaData. Class-wide keys sit on the teacher,
 * per-student keys on that student. Students write their own `stage` for hand-up;
 * the teacher writes stage for invite, ignore and step-down. atomicx has no room-level
 * metadata, and the engine caps each member's metaData at 60 characters.
 * The trophy count follows the same pattern and lives in `Trophy/trophyActions.ts`.
 */

/** On the teacher: the teacher's camera holds the main area and the shared content the side seat. */
const SWAP_KEY = 'edu.swap';
/** On the student: the teacher allows this student to draw on the shared content. */
const BOARD_AUTH_KEY = 'edu.boardAuth';
const STAGE_KEY = 'stage';

type MetaDataHolder = Pick<RoomParticipant, 'metaData'>;

export function readSwapped(teacher?: MetaDataHolder): boolean {
  return teacher?.metaData?.[SWAP_KEY] === '1';
}

export function readBoardAuthorized(student?: MetaDataHolder): boolean {
  return student?.metaData?.[BOARD_AUTH_KEY] === '1';
}

export enum StageCode {
  OffStage = 0,
  HandUp = 1,
  Staged = 2,
}

export const MAX_STUDENT_STAGE_SEATS = 6;
export const HAND_HOLD_SECONDS = 30;

export function getStudentStageCode(participant?: MetaDataHolder): StageCode {
  return (Number(participant?.metaData?.[STAGE_KEY]) || StageCode.OffStage) as StageCode;
}

export function writeStage(
  participant: Pick<RoomParticipant, 'userID' | 'metaData'>,
  code: StageCode,
): Promise<boolean> {
  const patch: Record<string, string> = { [STAGE_KEY]: String(code) };
  if (code === StageCode.OffStage && readBoardAuthorized(participant)) {
    patch[BOARD_AUTH_KEY] = '0';
  }
  return writeParticipantMetaData(
    participant.userID,
    patch,
    'Participants.ActionFailure.failed',
  );
}

export async function setSwapped(teacher: RoomParticipant, swapped: boolean): Promise<void> {
  await writeParticipantMetaData(teacher.userID, { [SWAP_KEY]: swapped ? '1' : '0' }, 'Participants.ActionFailure.failed');
}

/** Grants or revokes a student's drawing; the teacher is told, the class sees a chat line. */
export async function setBoardAuthorized(student: RoomParticipant, studentName: string, authorized: boolean): Promise<void> {
  const patch = { [BOARD_AUTH_KEY]: authorized ? '1' : '0' };
  if (!await writeParticipantMetaData(student.userID, patch, 'Participants.ActionFailure.failed')) {
    return;
  }
  TUIToast.success(t(authorized ? 'Education.AuthOnTeacher' : 'Education.AuthOffTeacher', { name: studentName }));
  // Fire-and-forget timeline line: a failed send drops the line, the
  // permission itself rides the student's metaData and stays authoritative.
  const roomID = useRoomStore().currentRoom.value?.roomID;
  if (roomID) {
    void sendNotice(EDU_CLASS_EVENT_ID, roomID, authorized ? 'board-auth-on' : 'board-auth-off', {
      targetName: studentName,
    }).catch((error) => {
      console.error('[RoomKit.classroom] board notice failed:', error);
    });
  }
}
