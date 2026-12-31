import { useScreenShare } from '../../../features/ScreenShare/useScreenShare';
import { computed, ref, watch } from 'vue';
import { useLoginStore, useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-vue3/room';
import type { RoomParticipant } from 'tuikit-atomicx-vue3/room';
import { useParticipantAutoLoad } from '../../../features/Participants/participantData';
import {
  MAX_STUDENT_STAGE_SEATS,
  readBoardAuthorized,
  readSwapped,
  setSwapped,
} from '../../../features/EduTools/classroomProtocol';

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
  useParticipantAutoLoad();

  const { currentRoom } = useRoomStore();
  const { displayedSharer: participantWithScreen } = useScreenShare();
  const { localParticipant, participantList } = useRoomParticipantStore();
  const { loginUserInfo } = useLoginStore();

  const classMode = computed(() => parseClassMode(currentRoom.value?.roomID));
  const teacherId = computed(() => currentRoom.value?.roomOwner?.userID ?? '');
  const isTeacher = computed(() => !!teacherId.value && teacherId.value === loginUserInfo.value?.userID);

  /** The local entry carries live device state, so it replaces the list copy; list order is kept. */
  const members = computed(() => {
    const local = localParticipant.value;
    const list = participantList.value.map(item => (
      local && item.userID === local.userID ? local : item
    ));
    return local && !list.some(item => item.userID === local.userID) ? [...list, local] : list;
  });

  const teacher = computed(() => members.value.find(item => item.userID === teacherId.value));

  // 1v1: once seated, the student keeps the seat while still in the room.
  const seatedStudentId = ref('');
  watch([members, teacherId], ([list, ownerId]) => {
    if (!ownerId) {
      return;
    }
    const isStillSeated = list.some(item => item.userID === seatedStudentId.value && item.userID !== ownerId);
    if (!isStillSeated) {
      seatedStudentId.value = list.find(item => item.userID !== ownerId)?.userID ?? '';
    }
  }, { immediate: true });

  const students = computed(() => {
    if (classMode.value === ClassMode.OneToOne) {
      const seated = members.value.find(item => item.userID === seatedStudentId.value);
      return seated ? [seated] : [];
    }
    return members.value
      .filter(item => item.userID !== teacherId.value)
      .slice(0, MAX_STUDENT_STAGE_SEATS);
  });

  /** Moving the share out of the main area needs both pictures: the teacher present and a whiteboard or screen share up. */
  const hasTeacherAndShare = computed(() => !!teacher.value && !!participantWithScreen.value);
  const isSwapped = computed(() => readSwapped(teacher.value));
  const isShareInMain = computed(() => !(isSwapped.value && hasTeacherAndShare.value));
  const canToggleShareInMain = computed(() => isTeacher.value && hasTeacherAndShare.value);

  /** Undefined until the local entry loads, so the state found on entry is not read as a change. */
  const isSelfDrawingAllowed = computed(() => (
    localParticipant.value ? readBoardAuthorized(localParticipant.value) : undefined
  ));

  /** Trades the main area between the shared content and the teacher's camera. Teacher only. */
  async function toggleShareInMain() {
    if (isTeacher.value && teacher.value) {
      await setSwapped(teacher.value, !isSwapped.value);
    }
  }

  return {
    classMode,
    isTeacher,
    teacher,
    students,
    isShareInMain,
    canToggleShareInMain,
    isSelfDrawingAllowed,
    toggleShareInMain,
  };
}

export type Classroom = ReturnType<typeof useClassroom>;
