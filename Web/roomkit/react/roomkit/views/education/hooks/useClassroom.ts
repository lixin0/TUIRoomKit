import { useEffect, useMemo, useState } from 'react';
import { useLoginStore, useRoomStore } from 'tuikit-atomicx-react/room';
import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { useParticipantAutoLoad } from '../../../features/Participants/participantData';
import { useShareParticipants } from '../../../features/Whiteboard/WhiteboardState';
import { MAX_STUDENT_STAGE_SEATS, useClassroomProtocol } from '../../../features/EduTools/classroomProtocol';

export type SeatRole = 'teacher' | 'student';

/** Classroom layout modes; the room id pattern decides which one a class runs. */
export enum ClassMode {
  /** One teacher and one student in the two-seat layout. */
  OneToOne = 'onetoone',
  /** One teacher and up to six students from the same list. */
  Small = 'small',
}

/** `edu_small_*` is a small (1v6) class. Every other room id, including `edu_1v1_*`, stays onetoone. */
export function parseClassMode(roomID?: string): ClassMode {
  return roomID?.startsWith('edu_small_') ? ClassMode.Small : ClassMode.OneToOne;
}

/** Portrait H5 small class fills every seat; an empty seat is `undefined`. PC and landscape show only who has joined. */
export function padStudentSeats(students: RoomParticipant[]): (RoomParticipant | undefined)[] {
  const missing = MAX_STUDENT_STAGE_SEATS - students.length;
  return missing > 0 ? [...students, ...Array.from({ length: missing }, () => undefined)] : students;
}

/**
 * Classroom state and the swap control. The classroom view calls it once and hands
 * the result to the board and the notices; the view remounts for every class,
 * so nothing here survives into the next one.
 *
 * The room owner is the teacher. Everyone else is a student. A 1v1 class keeps the
 * seated student until they leave. A small class shows the first six in list order.
 */
export function useClassroom() {
  // The participant list stays empty until something loads it.
  useParticipantAutoLoad();

  const { currentRoom } = useRoomStore();
  // The local board counts as the local share, so the board seat follows it like a screen share.
  const { localParticipant, participantList, participantWithScreen: sharer } = useShareParticipants();
  const { loginUserInfo } = useLoginStore();
  const { isSwapped: readSwapped, isBoardAuthorized, setSwapped } = useClassroomProtocol();

  const classMode = parseClassMode(currentRoom?.roomID);
  const teacherId = currentRoom?.roomOwner?.userID ?? '';
  const isTeacher = !!teacherId && teacherId === loginUserInfo?.userID;

  /** The local entry carries live device state, so it replaces the list copy; list order is kept. */
  const members = useMemo(() => {
    const list = participantList.map(item => (
      localParticipant && item.userID === localParticipant.userID ? localParticipant : item
    ));
    return localParticipant && !list.some(item => item.userID === localParticipant.userID)
      ? [...list, localParticipant]
      : list;
  }, [localParticipant, participantList]);

  const teacher = members.find(item => item.userID === teacherId);

  // 1v1: once seated, the student keeps the seat while still in the room.
  const [seatedStudentId, setSeatedStudentId] = useState('');
  let nextSeatedId = seatedStudentId;
  if (teacherId && !members.some(item => item.userID === seatedStudentId && item.userID !== teacherId)) {
    nextSeatedId = members.find(item => item.userID !== teacherId)?.userID ?? '';
  }
  useEffect(() => {
    if (nextSeatedId !== seatedStudentId) {
      setSeatedStudentId(nextSeatedId);
    }
  }, [nextSeatedId, seatedStudentId]);

  const students = useMemo(() => {
    if (classMode === ClassMode.OneToOne) {
      const seated = members.find(item => item.userID === nextSeatedId);
      return seated ? [seated] : [];
    }
    return members
      .filter(item => item.userID !== teacherId)
      .slice(0, MAX_STUDENT_STAGE_SEATS);
  }, [classMode, members, nextSeatedId, teacherId]);

  /** Moving the share out of the main area needs both pictures: the teacher present and a whiteboard or screen share up. */
  const hasTeacherAndShare = !!teacher && !!sharer;
  const isSwapped = readSwapped(teacher);
  const isShareInMain = !(isSwapped && hasTeacherAndShare);
  const canToggleShareInMain = isTeacher && hasTeacherAndShare;

  /** Undefined until the local entry loads, so the state found on entry is not read as a change. */
  const isSelfDrawingAllowed = localParticipant ? isBoardAuthorized(localParticipant) : undefined;

  /** Trades the main area between the shared content and the teacher's camera. Teacher only. */
  async function toggleShareInMain() {
    if (isTeacher && teacher) {
      await setSwapped(teacher, !isSwapped);
    }
  }

  return {
    classMode,
    isTeacher,
    teacher,
    students,
    sharer,
    isShareInMain,
    canToggleShareInMain,
    isSelfDrawingAllowed,
    toggleShareInMain,
  };
}

export type Classroom = ReturnType<typeof useClassroom>;
