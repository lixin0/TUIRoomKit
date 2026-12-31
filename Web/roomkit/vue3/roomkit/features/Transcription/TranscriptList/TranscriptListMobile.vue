<template>
  <div class="transcript-mobile">
    <TranscriptToolbar
      v-model:keyword="keyword"
      mobile
      @clear-search="clearSearch"
      @copy="copyLog"
      @settings="emit('open-settings')"
    />
    <TranscriptLog
      ref="listRef"
      :caption-mode="captionDisplayMode"
      :keyword="keyword"
      mobile
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useASRState } from '../useASRState';
import TranscriptLog from './TranscriptLog.vue';
import TranscriptToolbar from './TranscriptToolbar.vue';
import { useTranscriptToolbar } from './useTranscriptToolbar';

const emit = defineEmits<{
  'open-settings': [];
}>();

const { captionDisplayMode, ensureASRStarted } = useASRState();
const {
  keyword,
  listRef,
  clearSearch,
  copyLog,
} = useTranscriptToolbar();

onMounted(() => {
  ensureASRStarted();
});
</script>

<style scoped lang="scss">
.transcript-mobile {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}
</style>
