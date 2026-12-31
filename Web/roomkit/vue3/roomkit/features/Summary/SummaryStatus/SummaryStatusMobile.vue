<template>
  <TopbarStatusButton
    v-if="isSummaryOn"
    :label="t('Summary.GeneratingLabel')"
    mobile
    :compact="compact"
    @click="confirmStopSummary"
  >
    <template #icon>
      <IconMinutesSpark :size="10" />
    </template>
  </TopbarStatusButton>
</template>

<script setup lang="ts">
import { IconMinutesSpark, t } from '../../../base';
import TopbarStatusButton from '../../../layouts/TopbarStatusButton/TopbarStatusButton.vue';
import { useSummaryState } from '../useSummaryState';

defineProps<{
  compact?: boolean;
}>();

const { isSummaryOn, confirmStopSummary } = useSummaryState();
</script>
