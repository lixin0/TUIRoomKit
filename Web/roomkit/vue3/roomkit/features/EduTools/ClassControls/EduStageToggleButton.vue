<template>
  <component
    :is="canControl ? 'button' : 'span'"
    :type="canControl ? 'button' : undefined"
    :class="{ 'is-on': isStaged }"
    :title="label"
    @click="canControl && (
      isSelf ? stage?.toggleDownStage() : isStaged ? stage?.removeStage(participant) : stage?.moveStudentOnStage(participant)
    )"
  >
    <IconEduStageDown v-if="isStaged" :size="size" />
    <IconEduStagePodium v-else :size="size" />
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { RoomParticipant } from 'tuikit-atomicx-vue3/room';
import { IconEduStageDown, IconEduStagePodium, t } from '../../../base';
import { useParticipantPermission } from '../../Participants/participantData';
import { StageCode, getStudentStageCode } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';

const props = defineProps<{
  participant: RoomParticipant;
  stage?: EduSmallClassStage;
  isTeacher: boolean;
  size: number;
}>();

const { isLocal } = useParticipantPermission();

const isStaged = computed(() => getStudentStageCode(props.participant) === StageCode.Staged);
const isSelf = computed(() => isLocal(props.participant));
const canControl = computed(() => Boolean(props.stage) && (isSelf.value ? isStaged.value : props.isTeacher));
const label = computed(() => t(isStaged.value ? 'Education.Roster.MoveDown' : 'Education.Roster.MoveUp'));
</script>
