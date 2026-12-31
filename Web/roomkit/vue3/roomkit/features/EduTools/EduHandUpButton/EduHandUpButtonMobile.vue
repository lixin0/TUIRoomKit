<template>
  <button
    type="button"
    class="edu-handup-mobile"
    :class="{
      'is-landscape': landscape,
      'is-handup': isHandUp,
      'has-handup-countdown': localHandUpTime > 0,
    }"
    @click="isStaged ? stage.toggleDownStage() : stage.toggleHandUp()"
  >
    <IconEduStageDown v-if="isStaged" :size="iconSize" />
    <IconHand v-else :size="iconSize" />
    <span v-if="localHandUpTime > 0" class="edu-handup-countdown">{{ localHandUpTime }}</span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IconEduStageDown, IconHand } from '../../../base';
import { StageCode } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';

const props = withDefaults(defineProps<{
  stage: EduSmallClassStage;
  landscape?: boolean;
}>(), {
  landscape: false,
});

const isStaged = computed(() => props.stage.localStage.value === StageCode.Staged);
const isHandUp = computed(() => props.stage.localStage.value === StageCode.HandUp);
const localHandUpTime = computed(() => (isHandUp.value ? props.stage.localHandUpTime.value : 0));
const iconSize = computed(() => {
  if (localHandUpTime.value > 0) return 14;
  return props.landscape ? 18 : 20;
});
</script>

<style scoped lang="scss">
@use '../mixin' as edu-mixins;

.edu-handup-mobile {
  @include edu-mixins.edu-handup-countdown(9px, 1px);

  display: grid;
  flex-shrink: 0;
  place-items: center;
  align-self: center;
  width: 36px;
  height: 36px;
  padding: 0;
  color: #3a393a;
  cursor: pointer;
  background: var(--rk-bg-hover);
  border: 0;
  border-radius: 50%;

  &.is-landscape {
    background: rgba(255, 255, 255, 0.82);
    backdrop-filter: blur(10px);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  }

  &.is-handup {
    color: var(--rk-on-accent);
    background: var(--rk-brand);
  }
}

[data-rk-theme='dark'] .edu-handup-mobile:not(.is-handup) {
  color: #c6c6c6;

  &.is-landscape {
    background: rgba(0, 0, 0, 0.46);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
  }
}
</style>
