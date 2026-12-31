import { useRoomStore } from 'tuikit-atomicx-react/room';
import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { TUIToast, t } from '../../base';
import { EDU_CLASS_EVENT_ID, sendNotice } from '../Chat/customMessage';
import { useParticipantMetaData, useWriteParticipantMetaData } from '../Participants/participantMetaData';

/**
 * Classroom state kept on participant metaData. Only the teacher writes it: class-wide
 * keys on the teacher, per-student keys on that student. atomicx has no room-level
 * metadata, and the engine caps each member's metaData at 60 characters.
 * The trophy count follows the same pattern and lives in `Trophy/trophyActions.ts`.
 */

/** On the teacher: the teacher's camera holds the main area and the shared content the side seat. */
const SWAP_KEY = 'edu.swap';
/** On the student: the teacher allows this student to draw on the shared content. */
const BOARD_AUTH_KEY = 'edu.boardAuth';
/** On the student: small-class stage status (`0` off-stage, `1` hand-up, `2` on-stage). */
const STAGE_KEY = 'stage';

export enum StageCode {
  OffStage = 0,
  HandUp = 1,
  Staged = 2,
}

export const MAX_STUDENT_STAGE_SEATS = 6;
export const HAND_HOLD_SECONDS = 30;

type MetaDataHolder = Pick<RoomParticipant, 'metaData'>;

export function readSwapped(teacher?: MetaDataHolder): boolean {
  return teacher?.metaData?.[SWAP_KEY] === '1';
}

export function readBoardAuthorized(student?: MetaDataHolder): boolean {
  return student?.metaData?.[BOARD_AUTH_KEY] === '1';
}

export function getStudentStageCode(participant?: MetaDataHolder): StageCode {
  const raw = participant?.metaData?.[STAGE_KEY];
  return raw === '1' ? StageCode.HandUp : raw === '2' ? StageCode.Staged : StageCode.OffStage;
}

/**
 * React reads and writes metaData through hooks: the writer needs the live roster, and the
 * reader keeps a successful write visible when the engine does not echo it to the writer.
 */
export function useClassroomProtocol() {
  // `currentRoom` is a live getter, so the notice reads it through the state object after the await.
  const roomState = useRoomStore();
  const readMetaData = useParticipantMetaData();
  const writeParticipantMetaData = useWriteParticipantMetaData();

  function isSwapped(teacher?: RoomParticipant): boolean {
    return !!teacher && readSwapped({ metaData: readMetaData(teacher) });
  }

  function isBoardAuthorized(student?: RoomParticipant): boolean {
    return !!student && readBoardAuthorized({ metaData: readMetaData(student) });
  }

  function getStageCode(participant?: RoomParticipant): StageCode {
    return participant ? getStudentStageCode({ metaData: readMetaData(participant) }) : StageCode.OffStage;
  }

  async function setSwapped(teacher: RoomParticipant, swapped: boolean): Promise<void> {
    await writeParticipantMetaData(teacher.userID, { [SWAP_KEY]: swapped ? '1' : '0' }, 'Participants.ActionFailure.failed');
  }

  async function writeStage(participant: RoomParticipant, code: StageCode): Promise<boolean> {
    const patch: Record<string, string> = { [STAGE_KEY]: String(code) };
    if (code === StageCode.OffStage && isBoardAuthorized(participant)) {
      patch[BOARD_AUTH_KEY] = '0';
    }
    return writeParticipantMetaData(participant.userID, patch, 'Participants.ActionFailure.failed');
  }

  /** Grants or revokes a student's drawing; the teacher is told, the class sees a chat line. */
  async function setBoardAuthorized(student: RoomParticipant, studentName: string, authorized: boolean): Promise<void> {
    const patch = { [BOARD_AUTH_KEY]: authorized ? '1' : '0' };
    if (!await writeParticipantMetaData(student.userID, patch, 'Participants.ActionFailure.failed')) {
      return;
    }
    TUIToast.success(t(authorized ? 'Education.AuthOnTeacher' : 'Education.AuthOffTeacher', { name: studentName }));
    // Fire-and-forget timeline line: a failed send drops the line, the
    // permission itself rides the student's metaData and stays authoritative.
    const roomID = roomState.currentRoom?.roomID;
    if (roomID) {
      void sendNotice(EDU_CLASS_EVENT_ID, roomID, authorized ? 'board-auth-on' : 'board-auth-off', {
        targetName: studentName,
      }).catch((error) => {
        console.error('[RoomKit.classroom] board notice failed:', error);
      });
    }
  }

  return { isSwapped, isBoardAuthorized, getStageCode, setSwapped, setBoardAuthorized, writeStage };
}
