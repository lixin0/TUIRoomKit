<template>
  <ToolbarButtonMobile
    :label="t('Summary.RecordLabel')"
    :active="panelOpen"
    :running="isSummaryOn"
    @click="handleClick"
  >
    <IconMinutes :size="20" />
  </ToolbarButtonMobile>
</template>

<script setup lang="ts">
import { IconMinutes, t } from '../../../base';
import ToolbarButtonMobile from '../../../layouts/ToolbarButtonMobile/ToolbarButtonMobile.vue';
import { useSummaryState } from '../useSummaryState';

const props = defineProps<{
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
