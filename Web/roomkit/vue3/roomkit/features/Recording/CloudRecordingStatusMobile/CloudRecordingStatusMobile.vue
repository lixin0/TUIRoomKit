<template>
  <TopbarStatusButton
    v-if="isRecording"
    :label="isShortLabel ? 'REC' : t('CloudRecording.RecordingLabel')"
    tone="danger"
    mobile
    :compact="compact"
    :clickable="canRecord"
    :short-label="isShortLabel"
    @click="handleClick"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  RecordingStatus,
  ParticipantRole as RoomParticipantRole,
  useLoginStore,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-vue3/room';
import { TUIMessageBox, TUIToast, t, useI18n } from '../../../base';
import TopbarStatusButton from '../../../layouts/TopbarStatusButton/TopbarStatusButton.vue';
import { getRoomErrorKey } from '../../../utils/roomError';

defineProps<{
  compact?: boolean;
}>();

const { currentRoom, stopRecording } = useRoomStore();
const { loginUserInfo } = useLoginStore();
const { localParticipant } = useRoomParticipantStore();
const { language } = useI18n();

const isBusy = ref(false);
const isShortLabel = computed(() => !language.value.toLowerCase().startsWith('zh'));

const isRecording = computed(
  () => currentRoom.value?.recordingInfo?.status === RecordingStatus.Recording,
);

const canRecord = computed(() => {
  const userID = loginUserInfo.value?.userID;
  if (!userID) {
    return false;
  }
  if (currentRoom.value?.roomOwner?.userID === userID) {
    return true;
  }
  return localParticipant.value?.role === RoomParticipantRole.Admin;
});

let stopConfirm: ReturnType<typeof TUIMessageBox.confirm> | null = null;

watch([isRecording, canRecord], () => {
  stopConfirm?.close();
  stopConfirm = null;
});

async function handleClick() {
  if (!canRecord.value || isBusy.value) {
    return;
  }
  const pending = TUIMessageBox.danger({
    title: t('CloudRecording.StopTitle'),
    message: t('CloudRecording.StopContent'),
    confirmText: t('CloudRecording.StopConfirm'),
    cancelText: t('CloudRecording.Cancel'),
  });
  stopConfirm = pending;
  const confirmed = await pending;
  if (stopConfirm === pending) {
    stopConfirm = null;
  }
  if (!confirmed) {
    return;
  }
  isBusy.value = true;
  try {
    await stopRecording();
    TUIToast.success(t('CloudRecording.EndTitle'));
  } catch (error) {
    console.error('[RoomKit.stopRecording] Failed to stop cloud recording:', error);
    TUIToast.error(t(getRoomErrorKey(error, { fallback: 'CloudRecording.StopError' })));
  } finally {
    isBusy.value = false;
  }
}
</script>
