<template>
  <component
    :is="canToggle ? 'button' : 'span'"
    class="edu-roster-handup-btn"
    :class="{ 'is-on': isHandUp, 'has-handup-countdown': localHandUpTime > 0 }"
    :type="canToggle ? 'button' : undefined"
    :title="label"
    @click="canToggle && stage?.toggleHandUp()"
  >
    <IconHand :size="localHandUpTime > 0 ? 12 : 16" />
    <span v-if="localHandUpTime > 0" class="edu-handup-countdown">{{ localHandUpTime }}</span>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { RoomParticipant } from 'tuikit-atomicx-vue3/room';
import { IconHand, t } from '../../../base';
import { useParticipantPermission } from '../../Participants/participantData';
import { StageCode, getStudentStageCode } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';

const props = defineProps<{
  participant: RoomParticipant;
  stage?: EduSmallClassStage;
  isTeacher: boolean;
  disabled?: boolean;
}>();

const { isLocal } = useParticipantPermission();

const stageCode = computed(() => getStudentStageCode(props.participant));
const isHandUp = computed(() => stageCode.value === StageCode.HandUp);
const isStaged = computed(() => stageCode.value === StageCode.Staged);
const isSelf = computed(() => isLocal(props.participant));
const canToggle = computed(() => (
  Boolean(props.stage) && !props.disabled && isSelf.value && !props.isTeacher && !isStaged.value
));
const localHandUpTime = computed(() => (
  canToggle.value && isHandUp.value && props.stage ? props.stage.localHandUpTime.value : 0
));

const label = computed(() => {
  if (isSelf.value && isStaged.value) return t('Education.Toast.HandWhileStaged');
  if (isSelf.value) return t(isHandUp.value ? 'Education.Stage.CancelHand' : 'Education.Stage.RaiseHand');
  return t(isHandUp.value ? 'Education.Roster.HandUp' : 'Education.Roster.HandIdle');
});
</script>

<style scoped lang="scss">
@use '../mixin' as edu-mixins;

.edu-roster-handup-btn {
  @include edu-mixins.edu-handup-countdown(8px);
}
</style>
