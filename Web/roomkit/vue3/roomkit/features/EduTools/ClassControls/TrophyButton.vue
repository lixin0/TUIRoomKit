<template>
  <component
    :is="canControl ? 'button' : 'span'"
    :type="canControl ? 'button' : undefined"
    :class="{ 'is-on': trophyCount > 0 }"
    :title="label"
    @click="canControl && sendTrophy(participant)"
  >
    <IconTrophyUi :size="size" />
    <small v-if="showCount && trophyCount" class="edu-trophy-count">{{ trophyCount }}</small>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { RoomParticipant } from 'tuikit-atomicx-vue3/room';
import { IconTrophyUi, t } from '../../../base';
import { useParticipantPermission } from '../../Participants/participantData';
import { readTrophyCount, sendTrophy } from '../Trophy/trophyActions';

const props = defineProps<{
  participant: RoomParticipant;
  isTeacher: boolean;
  size: number;
  showCount?: boolean;
}>();

const { isLocal } = useParticipantPermission();

const trophyCount = computed(() => readTrophyCount(props.participant));
const canControl = computed(() => props.isTeacher && !isLocal(props.participant));
const label = computed(() => t(canControl.value ? 'Education.Roster.GiveTrophy' : 'Education.Roster.Trophy'));
</script>

<style scoped lang="scss">
.edu-trophy-count {
  position: absolute;
  right: 0;
  bottom: 2px;
  font-size: var(--rk-fs-xs);
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  pointer-events: none;
}
</style>
