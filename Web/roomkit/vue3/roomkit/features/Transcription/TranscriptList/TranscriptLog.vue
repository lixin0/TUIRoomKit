<template>
  <div class="transcript-list" :class="{ 'transcript-list-mobile': mobile }">
    <div v-if="isSearchEmpty" class="transcript-empty">
      <IconSearchEmpty class="transcript-empty-icon" />
      <p class="transcript-empty-title">
        {{ t('AITools.SearchNoResult', { keyword: keywordLabel }) }}
      </p>
    </div>
    <div v-else-if="isIdleEmpty" class="transcript-empty">
      <IconTranscriptEmpty class="transcript-empty-icon" />
      <p class="transcript-empty-title">
        {{ t(asrOn ? 'AITools.TranscriptEmpty' : 'AITools.TranscriptNoContent') }}
      </p>
    </div>
    <div v-else class="transcript-scroll">
      <TUIList
        class="transcript-log"
        variant="plain"
        height="100%"
        item-size="auto"
        :item-height="72"
        :overscan="8"
        :scrollbar="true"
        :stick-to-bottom="!keyword"
        :at-bottom-threshold="32"
        jump-to-end
        :jump-label="t('RoomChat.jump_to_latest')"
      >
        <div
          v-for="(item, index) in visibleItems"
          :key="item.key"
          :class="[item.kind === 'gap' ? 'transcript-gap' : 'transcript-entry', { 'is-first': index === 0 }]"
        >
          <span v-if="item.kind === 'gap'" class="transcript-gap-text">
            {{ item.label }}
          </span>
          <template v-else>
            <TUIAvatar
              class="transcript-entry-avatar"
              :src="item.avatarUrl"
              :alt="item.speakerName"
              :size="24"
            />
            <div class="transcript-entry-main">
              <div class="transcript-entry-head">
                <span class="transcript-entry-name">{{ item.speakerName }}</span>
                <span class="transcript-entry-time">{{ item.time }}</span>
              </div>
              <div class="transcript-entry-bubble">
                <div class="transcript-entry-text">
                  {{ item.sourceText }}
                  <TypingDots v-if="item.isLive" class="transcript-typing" />
                </div>
                <div
                  v-if="item.translationText"
                  class="transcript-entry-trans"
                >
                  {{ item.translationText }}
                  <TypingDots v-if="item.isLive" class="transcript-typing" />
                </div>
              </div>
            </div>
          </template>
        </div>
      </TUIList>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IconSearchEmpty, IconTranscriptEmpty, TUIAvatar, TUIList, t } from '../../../base';
import { formatTimestampToTime } from '../../../utils/formatTimestamp';
import {
  getDisplayAvatar,
  getDisplayName,
  getRecordLines,
} from '../display';
import { useASRState, useRoomAITranscriberState } from '../useASRState';
import TypingDots from './TypingDots.vue';
import type { CaptionDisplayMode } from '../constants';

interface MessageRow {
  kind: 'message';
  key: string;
  avatarUrl: string;
  speakerName: string;
  time: string;
  sourceText: string;
  translationText: string;
  isLive: boolean;
}

interface GapRow {
  kind: 'gap';
  key: string;
  label: string;
}

type TranscriptRow = MessageRow | GapRow;

const props = withDefaults(defineProps<{
  captionMode?: CaptionDisplayMode;
  keyword?: string;
  mobile?: boolean;
}>(), {
  captionMode: 'bilingual',
  keyword: '',
  mobile: false,
});

const { asrOn, transcriptGaps } = useASRState();
const { realtimeMessageList } = useRoomAITranscriberState();

const keywordLabel = computed(() => props.keyword.trim());

const visibleItems = computed((): TranscriptRow[] => {
  const keyword = keywordLabel.value.toLowerCase();
  const rows: TranscriptRow[] = [];
  const gapsAfterSegment = new Map(
    transcriptGaps.value.map(gap => [gap.afterSegmentId, gap]),
  );

  realtimeMessageList.value.forEach((message) => {
    if (
      message.sourceText
      && typeof message.timestamp === 'number'
      && Number.isFinite(message.timestamp)
    ) {
      const speakerUserId = message.speakerUserId || 'unknown';
      const speakerName = getDisplayName(speakerUserId);
      const { source, translation } = getRecordLines(message, props.captionMode);
      if (!keyword || [speakerName, source, translation].join('\n').toLowerCase().includes(keyword)) {
        rows.push({
          kind: 'message',
          key: message.segmentId,
          avatarUrl: getDisplayAvatar(speakerUserId),
          speakerName,
          time: formatTimestampToTime(message.timestamp, 'HH:mm:ss'),
          sourceText: source,
          translationText: translation,
          isLive: message.isCompleted === false,
        });
      }
    }

    const gap = gapsAfterSegment.get(message.segmentId);
    if (gap && !keyword) {
      rows.push({
        kind: 'gap',
        key: gap.key,
        label: t('AITools.TranscriptionGap', {
          start: gap.startTime,
          end: gap.endTime || t('AITools.Now'),
        }),
      });
    }
  });

  return rows;
});

const isSearchEmpty = computed(
  () => Boolean(keywordLabel.value) && visibleItems.value.length === 0,
);

const isIdleEmpty = computed(
  () => !keywordLabel.value && visibleItems.value.length === 0,
);

function getLogSnapshot() {
  let count = 0;
  const text = visibleItems.value.map((row) => {
    if (row.kind === 'gap') {
      return `—— ${row.label} ——`;
    }
    count += 1;
    const translation = row.translationText ? `\n${row.translationText}` : '';
    return `[${row.time}] ${row.speakerName}：${row.sourceText}${translation}`;
  }).join('\n');
  return { text, count };
}

defineExpose({ getLogSnapshot });
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as *;

.transcript-list {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  height: 0;
  min-height: 0;
}

.transcript-scroll {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.transcript-log {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 4px 16px 12px;
}

.transcript-empty {
  @include panel-empty-state;
}

.transcript-empty-icon {
  @include panel-empty-art;
}

.transcript-empty-title {
  @include panel-empty-title;
}

.transcript-list-mobile .transcript-empty-title {
  @include panel-empty-title-mobile;
}

.transcript-entry {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  width: 100%;
  padding: 10px 0 0;

  &.is-first {
    padding-top: 0;
  }
}

.transcript-gap {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  padding: 16px 0 6px;

  &.is-first {
    padding-top: 0;
  }

  &::before,
  &::after {
    flex: 1;
    height: 1px;
    content: '';
    background: var(--rk-border);
  }
}

.transcript-gap-text {
  box-sizing: border-box;
  flex: none;
  max-width: 82%;
  padding: 4px 12px;
  font-size: var(--rk-fs-sm);
  font-variant-numeric: tabular-nums;
  line-height: 16px;
  color: var(--rk-text-secondary);
  text-align: center;
  background: var(--rk-bg-hover);
  border-radius: var(--rk-radius-pill);
}

.transcript-entry-avatar {
  flex: none;
  margin-top: 2px;
}

.transcript-entry-main {
  flex: 1;
  min-width: 0;
}

.transcript-entry-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin-bottom: 4px;
  line-height: 20px;
}

.transcript-entry-name {
  @include ellipsis;

  font-size: var(--rk-fs-sm);
  font-weight: 600;
  color: var(--rk-text-primary);
}

.transcript-entry-time {
  flex: none;
  font-size: var(--rk-fs-sm);
  font-variant-numeric: tabular-nums;
  color: var(--rk-text-tertiary);
}

.transcript-entry-bubble {
  box-sizing: border-box;
  display: inline-block;
  max-width: 100%;
  padding: 8px 12px;
  background: color-mix(in srgb, var(--rk-text-primary) 4%, var(--rk-bg-surface));
  border-radius: 12px;
  border-top-left-radius: 4px;
}

.transcript-entry-text {
  font-size: var(--rk-fs-md);
  line-height: 1.55;
  color: var(--rk-text-primary);
  word-break: break-word;
}

.transcript-entry-trans {
  padding-top: 5px;
  margin-top: 5px;
  font-size: var(--rk-fs-sm);
  line-height: 1.5;
  color: var(--rk-text-secondary);
  word-break: break-word;
  border-top: 1px solid var(--rk-border);
}

.transcript-typing {
  margin-left: 4px;
  color: var(--rk-text-tertiary);
  vertical-align: middle;
}
</style>
