<template>
  <div class="edu-handup-dock">
    <EduStageManagePanel
      v-if="isTeacher"
      v-show="panelOpen"
      :stage="stage"
      @close="panelOpen = false"
    />
    <button
      type="button"
      class="edu-handup-trigger"
      :class="{
        'is-handup': isHandUp,
        'is-open': isTeacher && panelOpen,
        'has-handup-countdown': localHandUpTime > 0,
      }"
      :title="label"
      @click="onClick"
    >
      <IconEduStageDown v-if="isStaged" :size="18" />
      <IconHand v-else :size="localHandUpTime > 0 ? 16 : 18" />
      <span v-if="localHandUpTime > 0" class="edu-handup-countdown">{{ localHandUpTime }}</span>
      <span v-if="isTeacher && handCount > 0" class="edu-handup-badge">{{ handCount }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { IconEduStageDown, IconHand, t } from '../../../base';
import { StageCode } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';
import EduStageManagePanel from './EduStageManagePanel.vue';

const props = defineProps<{
  stage: EduSmallClassStage;
  isTeacher: boolean;
}>();

const panelOpen = ref(false);

const isStaged = computed(() => !props.isTeacher && props.stage.localStage.value === StageCode.Staged);
const isHandUp = computed(() => !props.isTeacher && props.stage.localStage.value === StageCode.HandUp);
const handCount = computed(() => props.stage.handUpList.value.length);
const localHandUpTime = computed(() => (isHandUp.value ? props.stage.localHandUpTime.value : 0));

const label = computed(() => {
  if (props.isTeacher) {
    return t('Education.Hands.View');
  }
  if (isStaged.value) {
    return t('Education.Roster.MoveDown');
  }
  return t(isHandUp.value ? 'Education.Stage.CancelHand' : 'Education.Stage.RaiseHand');
});

function onClick() {
  if (props.isTeacher) {
    panelOpen.value = !panelOpen.value;
    return;
  }
  if (isStaged.value) {
    void props.stage.toggleDownStage();
    return;
  }
  void props.stage.toggleHandUp();
}
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins';
@use '../mixin' as edu-mixins;

.edu-handup-dock {
  position: relative;
}

.edu-handup-trigger {
  @include mixins.edu-float-fab;
  @include edu-mixins.edu-handup-countdown(10px, 1px);

  &.is-handup,
  &.is-handup:hover {
    color: var(--rk-on-accent);
    background: var(--rk-brand);
    border-color: var(--rk-brand);
  }
}

.edu-handup-badge {
  @include mixins.edu-float-badge(var(--rk-brand));
}
</style>
