<template>
  <div class="home-view">
    <component
      :is="PreClassView"
      v-if="!showClass"
      class="home-preclass"
      :role="classRole"
      :resumeRoomID="resumeRoomID"
      @join="enterFromLobby"
      @logout="logout"
      @role-change="switchClassRole"
      @resume-dismiss="forgetResumeRoom"
    />
    <div v-show="showClass" ref="roomContainer" class="home-classroom" />
    <!-- Pre-join device check: `join` from the lobby only opens this page;
         joinRoom runs when the page emits `enter`. -->
    <DeviceDetect
      v-if="precheckRoomID"
      :roomID="precheckRoomID"
      @close="precheckRoomID = ''"
      @enter="enterFromPrecheck"
    />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { LoginStatus, useLoginStore } from 'tuikit-atomicx-vue3/room';
import { DeviceDetect, PreClassView, RoomKitEvent, RoomKitManager, RoomKitScene } from '@tencentcloud/roomkit-web-vue3';
import type { CoursewareItem } from '@tencentcloud/roomkit-web-vue3';
import { clearAutoLoginRecord } from '../../features/Login/hooks/useLoginSession';
import {
  classRole,
  forgetResumeRoom,
  rememberResumeRoom,
  resumeRoomID,
  switchClassRole,
} from './lobbyState';

const coursewareBase = 'https://web.sdk.qcloud.com/hybrid/room/courseware/';

const coursewareList: CoursewareItem[] = [
  { coursewareID: 'math', url: `${coursewareBase}math.pdf`, name: '椭圆的数学奥秘.pdf', totalPageCount: 9 },
  { coursewareID: 'math-static', url: `${coursewareBase}math-static.pptx`, name: '数学静态课件-认识图形.pptx', totalPageCount: 10 },
  { coursewareID: 'english-dynamic', url: `${coursewareBase}english-dynamic.pptx`, name: '英语动态课件-Animals.pptx', totalPageCount: 10 },
];

const user = JSON.parse(sessionStorage.getItem('tuiRoom-userInfo') || '{}');
const credentials = { sdkAppID: user.SDKAppID, userID: user.userID, userSig: user.userSig };

const router = useRouter();
const { login, logout: logoutUser, loginStatus } = useLoginStore();

const roomContainer = ref<HTMLElement>();
const showClass = ref(false);
const precheckRoomID = ref('');

const roomKitManager = RoomKitManager.getInstance(credentials);
roomKitManager.subscribeEvent(RoomKitEvent.onRoomExited, closeClassroom);

function closeClassroom() {
  forgetResumeRoom();
  showClass.value = false;
  precheckRoomID.value = '';
}

async function ensureLogin() {
  if (loginStatus.value !== LoginStatus.LOGINED) {
    await login(credentials);
  }
}

function enterFromLobby(roomID: string) {
  precheckRoomID.value = roomID;
}

/** The classroom container must be visible while the join runs its loading view. */
async function enterFromPrecheck(preference: { preferCameraOn: boolean; preferMicrophoneOn: boolean }) {
  const roomID = precheckRoomID.value;
  showClass.value = true;
  precheckRoomID.value = '';
  roomKitManager.setCoursewareList(coursewareList);
  try {
    await roomKitManager.join(roomID, {
      scene: RoomKitScene.education,
      container: { appendTo: roomContainer.value! },
      autoOpenCamera: preference.preferCameraOn,
      autoOpenMicrophone: preference.preferMicrophoneOn,
    });
  } catch (error) {
    closeClassroom();
    console.error('[Home] Failed to enter the class:', error);
    return;
  }
  rememberResumeRoom(roomID);
}

async function logout() {
  sessionStorage.removeItem('tuiRoom-userInfo');
  clearAutoLoginRecord();
  forgetResumeRoom();
  await logoutUser().catch(() => {});
  router.replace('/login');
}

// A refresh inside a class lands in the lobby, which offers the resume banner instead of entering here.
onMounted(async () => {
  // The lobby preview and the course list both need a logged-in engine.
  await ensureLogin();
});

onBeforeUnmount(() => {
  roomKitManager.unsubscribeEvent(RoomKitEvent.onRoomExited, closeClassroom);
  RoomKitManager.destroyInstance();
});
</script>

<style lang="scss" scoped>
.home-view,
.home-preclass,
.home-classroom {
  width: 100%;
  height: 100%;
}
</style>
