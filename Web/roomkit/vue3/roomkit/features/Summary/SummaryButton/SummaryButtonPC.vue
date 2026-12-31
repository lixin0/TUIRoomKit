<template>
  <ToolbarButtonPC
    :label="t('Summary.RecordLabel')"
    :icon="IconMinutes"
    :active="active ?? panelOpen"
    :running="isSummaryOn"
    :overflow-behavior="{ select: handleClick }"
    @click="handleClick"
  />
</template>

<script setup lang="ts">
import { IconMinutes, t } from '../../../base';
import ToolbarButtonPC from '../../../layouts/ToolbarButtonPC/ToolbarButtonPC.vue';
import { useSummaryState } from '../useSummaryState';

const props = defineProps<{
  active?: boolean;
  panelOpen?: boolean;
}>();

const emit = defineEmits<{
  'toggle-panel': [open: boolean];
}>();

const { isSummaryOn, startSummary } = useSummaryState();

function handleClick() {
  const opening = !props.panelOpen;
  if (opening && !isSummaryOn.value) {
    void startSummary();
  }
  emit('toggle-panel', opening);
}
</script>
