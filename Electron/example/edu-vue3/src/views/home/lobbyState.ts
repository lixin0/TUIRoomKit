import { ref } from 'vue';

export type ClassRole = 'teacher' | 'assistant' | 'student';

const ROLE_STORAGE_KEY = 'tuiRoom-classRole';
const RESUME_ROOM_STORAGE_KEY = 'tuiRoom-resumeRoomID';

/** The window keeps the last pick; a fresh session starts as a teacher. */
function readInitialRole(): ClassRole {
  const storedRole = sessionStorage.getItem(ROLE_STORAGE_KEY);
  if (storedRole === 'teacher' || storedRole === 'assistant' || storedRole === 'student') {
    return storedRole;
  }
  return 'teacher';
}

export const classRole = ref<ClassRole>(readInitialRole());

export function switchClassRole(role: ClassRole) {
  classRole.value = role;
  sessionStorage.setItem(ROLE_STORAGE_KEY, role);
}

/**
 * HomeView records the class on enter and clears it on any `exited`, so a record
 * that survives into the lobby means this window was refreshed while in class.
 */
export const resumeRoomID = ref(sessionStorage.getItem(RESUME_ROOM_STORAGE_KEY) || '');

export function rememberResumeRoom(roomID: string) {
  sessionStorage.setItem(RESUME_ROOM_STORAGE_KEY, roomID);
}

export function forgetResumeRoom() {
  sessionStorage.removeItem(RESUME_ROOM_STORAGE_KEY);
  resumeRoomID.value = '';
}
