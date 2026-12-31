<template>
  <div class="transcript-panel">
    <TranscriptToolbar
      v-model:keyword="keyword"
      :settings-pressed="isSettingsOpen"
      @clear-search="clearSearch"
      @copy="copyLog"
      @settings="isSettingsOpen = !isSettingsOpen"
      @close-settings="isSettingsOpen = false"
    >
      <template #settings>
        <SubtitleSettings />
      </template>
    </TranscriptToolbar>
    <TranscriptLog
      ref="listRef"
      :caption-mode="captionDisplayMode"
      :keyword="keyword"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useASRState } from '../useASRState';
import SubtitleSettings from './SubtitleSettings.vue';
import TranscriptLog from './TranscriptLog.vue';
import TranscriptToolbar from './TranscriptToolbar.vue';
import { useTranscriptToolbar } from './useTranscriptToolbar';

const { captionDisplayMode, ensureASRStarted } = useASRState();

const isSettingsOpen = ref(false);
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
.transcript-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
</style>
