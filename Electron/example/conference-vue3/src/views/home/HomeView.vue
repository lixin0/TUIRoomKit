<template>
  <RoomKitProvider
    class="home-host"
    scene="conference"
  >
    <div class="home-view">
      <PreConferenceView
        v-if="!showConference"
        class="home-preconference"
        :defaultRoomID="linkRoomID"
        :resumeRoomID="isReload ? linkRoomID : ''"
        @create="createMeeting"
        @join="joinMeeting"
        @logout="logout"
        @resume-dismiss="setRoomQuery()"
      />
      <div v-show="showConference" ref="roomContainer" class="home-conference" />
      <RoomInvitation @accept="params => joinMeeting(params.roomID, params.password)" />
    </div>
  </RoomKitProvider>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { LoginStatus, useDeviceStore, useLoginStore } from 'tuikit-atomicx-vue3/room';
import { PreConferenceView, RoomKitEvent, RoomKitManager, RoomKitProvider, TUIToast, t } from '@tencentcloud/roomkit-web-vue3';
import { endSession, getSession } from '../../features/Login';
import type { LoginUserInfo } from '../../features/Login';
import { RoomInvitation } from '../../features/Invitation';
import { generateRoomID } from '../../utils/roomID';

// The router guard only lets a signed-in user reach this page.
const user = getSession() as LoginUserInfo;
const credentials = { sdkAppID: user.SDKAppID, userID: user.userID, userSig: user.userSig };

const route = useRoute();
const router = useRouter();
const { login, logout: logoutUser, loginStatus, loginUserInfo } = useLoginStore();
const { isCameraTesting, isMicrophoneTesting } = useDeviceStore();

const roomContainer = ref<HTMLElement>();
const showConference = ref(false);

/** An invite link or a refresh inside a meeting lands here with `?roomID=`. */
const linkRoomID = computed(() => String(route.query.roomID || ''));
const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
const isReload = navigation?.type === 'reload';

function setRoomQuery(roomID?: string) {
  return router.replace({ query: { ...route.query, roomID } });
}

async function closeConference() {
  await setRoomQuery();
  showConference.value = false;
}

const roomKitManager = RoomKitManager.getInstance(credentials);
roomKitManager.subscribeEvent(RoomKitEvent.onRoomExited, closeConference);

/** Carry the preconference preview into the room. */
function getMediaPreference() {
  return { autoOpenCamera: isCameraTesting.value, autoOpenMicrophone: isMicrophoneTesting.value };
}

async function createMeeting() {
  const roomID = generateRoomID();
  const mediaPreference = getMediaPreference();
  showConference.value = true;

  // Cap the name so a long nickname can't push roomName past the create limit.
  const nickname = loginUserInfo.value?.nickname?.trim() || '';
  const name = nickname && nickname !== credentials.userID
    ? [...nickname].slice(0, 10).join('')
    : t('Schedule.DefaultUserName', { userID: [...credentials.userID].slice(0, 10).join('') });
  try {
    await roomKitManager.createAndJoin(roomID, {
      roomName: t('Schedule.DefaultTopic', { name }),
      container: { appendTo: roomContainer.value! },
      ...mediaPreference,
    });
  } catch {
    await closeConference();
    return;
  }
  await setRoomQuery(roomID);
}

async function joinMeeting(roomID: string, password?: string) {
  const mediaPreference = getMediaPreference();
  showConference.value = true;

  try {
    await roomKitManager.join(roomID, { password, container: { appendTo: roomContainer.value! }, ...mediaPreference });
  } catch {
    await closeConference();
    return;
  }
  await setRoomQuery(roomID);
}

async function logout() {
  endSession('logout');
  await logoutUser().catch(() => {});
  router.replace('/login');
}

// The login page signs the SDK in; a page reload drops that, so sign back in from the session.
onMounted(async () => {
  if (loginStatus.value === LoginStatus.LOGINED) {
    return;
  }
  try {
    await login(credentials);
  } catch (error) {
    console.error('[Home] Failed to log in:', error);
    TUIToast.error({ message: t('Login.LoginFailed') });
    endSession('expired');
    router.replace('/login');
  }
});

onBeforeUnmount(() => {
  roomKitManager.unsubscribeEvent(RoomKitEvent.onRoomExited, closeConference);
  RoomKitManager.destroyInstance();
});
</script>

<style lang="scss" scoped>
.home-host,
.home-host :deep(.rk-root-slot),
.home-view,
.home-preconference,
.home-conference {
  width: 100%;
  height: 100%;
}

.home-view {
  background-color: var(--bg-color-topbar);
}
</style>
