import { effectScope } from 'vue';
import type { EffectScope } from 'vue';
import { LoginStatus, useLoginStore } from 'tuikit-atomicx-vue3/room';
import type { RoomKitCredentials } from '../types';

export function createRoomLogin(credentials: RoomKitCredentials) {
  let subscription: { scope: EffectScope; state: ReturnType<typeof useLoginStore> } | undefined;

  function getLoginState(): ReturnType<typeof useLoginStore> {
    if (!subscription) {
      const scope = effectScope(true);
      subscription = { scope, state: scope.run(useLoginStore)! };
    }
    return subscription.state;
  }

  function isCurrentUserLoggedIn(): boolean {
    const { loginStatus, loginUserInfo } = getLoginState();
    return loginStatus.value === LoginStatus.LOGINED && loginUserInfo.value?.userID === credentials.userID;
  }

  async function ensureLoggedIn(signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    if (isCurrentUserLoggedIn()) {
      return;
    }
    try {
      await getLoginState().login(credentials);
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
      await getLoginState().setSelfInfo({ userID: credentials.userID, nickname: userName, avatarURL });
    }
  }

  async function logout(): Promise<void> {
    try {
      if (isCurrentUserLoggedIn()) {
        await getLoginState().logout();
      }
    } finally {
      subscription?.scope.stop();
      subscription = undefined;
    }
  }

  return {
    getLoginState,
    get currentUserId() {
      return getLoginState().loginUserInfo.value?.userID;
    },
    ensureLoggedIn,
    syncUserProfile,
    logout,
  };
}
