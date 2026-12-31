<template>
  <RoomKitProvider cover>
    <SchedulePanel
      v-model:open="isPanelOpen"
      :load-contact-list="loadContactList"
      :user-name="userName"
      :default-room-name="defaultRoomName"
      :schedule="input => scheduleRoom(input, { roomID })"
      @closed="emit('closed')"
    />
  </RoomKitProvider>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useLoginStore } from 'tuikit-atomicx-vue3/room';
import { RoomKitProvider } from '../../../base';
import { useRoomKitState } from '../../../core';
import { useContactLoader } from '../../../features/Participants/contactData';
import { scheduleRoom } from '../../../features/Schedule/scheduleActions';
import SchedulePanel from '../../../features/Schedule/SchedulePanel/SchedulePanel.vue';

defineProps<{
  roomID: string;
  defaultRoomName?: string;
}>();

const emit = defineEmits<{
  closed: [];
}>();

const { contactList } = useRoomKitState();
const loadContactList = useContactLoader(contactList);
const { loginUserInfo } = useLoginStore();
const userName = computed(() => loginUserInfo.value?.nickname || loginUserInfo.value?.userID || '');
const isPanelOpen = ref(false);

onMounted(() => {
  isPanelOpen.value = true;
});
</script>
