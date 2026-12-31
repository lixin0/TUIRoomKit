import { LoginStatus } from 'tuikit-atomicx-react/room';
import { atomicState, releaseAtomicState } from '../../atomicState';
import type { RoomKitCredentials } from '../types';

export function createRoomLogin(credentials: RoomKitCredentials) {
  function isCurrentUserLoggedIn(): boolean {
    return atomicState.loginStatus === LoginStatus.LOGINED && atomicState.loginUserId === credentials.userID;
  }

  async function ensureLoggedIn(signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    if (isCurrentUserLoggedIn()) {
      return;
    }
    try {
      await atomicState.login.login(credentials);
    } catch (error) {
      signal.throwIfAborted();
      if (!isCurrentUserLoggedIn()) {
        throw error;
      }
    }
  }

  async function syncUserProfile(): Promise<void> {
    const { userName, avatarURL } = credentials;
    if (userName !== undefined || avatarURL !== undefined) {
      await atomicState.login.setSelfInfo({
        userID: credentials.userID,
        nickname: userName,
        avatarURL,
      });
    }
  }

  async function logout(): Promise<void> {
    try {
      if (isCurrentUserLoggedIn()) {
        await atomicState.login.logout();
      }
    } finally {
      releaseAtomicState();
    }
  }

  return {
    get currentUserId() {
      return atomicState.loginUserId;
    },
    ensureLoggedIn,
    syncUserProfile,
    logout,
  };
}
