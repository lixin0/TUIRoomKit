<template>
  <component
    :is="canControl ? 'button' : 'span'"
    :type="canControl ? 'button' : undefined"
    :class="{ 'is-on': isMicOn }"
    :title="label"
    @click="canControl && (!canToggleOwnDevice || canToggleOwnDevice()) && toggleMic(participant)"
  >
    <IconMic v-if="isMicOn" :size="size" />
    <IconMicOff v-else :size="size" />
  </component>
</template>

<script setup lang="ts">
/* Renders only the icon button; the roster cell and the seat overlay style it from outside. */
import { computed } from 'vue';
import { DeviceStatus } from 'tuikit-atomicx-vue3/room';
import type { RoomParticipant } from 'tuikit-atomicx-vue3/room';
import { IconMic, IconMicOff, t } from '../../../base';
import { useParticipantActions } from '../../Participants/participantActions';
import { useParticipantPermission } from '../../Participants/participantData';

const props = defineProps<{
  participant: RoomParticipant;
  isTeacher: boolean;
  size: number;
  canToggleOwnDevice?: () => boolean;
  disabled?: boolean;
}>();

const { isLocal } = useParticipantPermission();
const { toggleMic } = useParticipantActions({ education: true });

const isSelf = computed(() => isLocal(props.participant));
const isMicOn = computed(() => props.participant.microphoneStatus === DeviceStatus.On);
/** A student works only their own mic; anyone else's shows as status. */
const canControl = computed(() => !props.disabled && (isSelf.value || props.isTeacher));
const label = computed(() => {
  if (!canControl.value) {
    return t(isMicOn.value ? 'Participants.MicOnHint' : 'Participants.MicOffHint');
  }
  if (isMicOn.value) {
    return t('Participants.MicClose');
  }
  return t(props.isTeacher && !isSelf.value ? 'Education.Roster.RequestMic' : 'Participants.MicOpen');
});
</script>
