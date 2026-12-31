<template>
  <TopbarStatusButton
    v-if="asrOn"
    :label="t('AITools.Transcribing')"
    :tooltip="t('AITools.StopTranscription')"
    :compact="compact"
    @click="confirmStopASR"
  >
    <template #icon>
      <IconTranscriptionStatus :size="12" />
    </template>
  </TopbarStatusButton>
</template>

<script setup lang="ts">
import { IconTranscriptionStatus, t } from '../../../base';
import TopbarStatusButton from '../../../layouts/TopbarStatusButton/TopbarStatusButton.vue';
import { useASRState } from '../useASRState';

defineProps<{
  compact?: boolean;
}>();

const { asrOn, confirmStopASR } = useASRState();
</script>
