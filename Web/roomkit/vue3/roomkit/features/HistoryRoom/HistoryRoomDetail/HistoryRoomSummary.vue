<template>
  <section
    class="history-room-notes"
    :class="{
      'is-mobile': mobile,
      'has-wash': record.summaryStatus !== 'generating',
    }"
    :aria-label="t('HistoryRoom.Notes')"
  >
    <header class="history-room-notes-bar" :class="{ 'is-pending-mobile': mobile && record.summaryStatus === 'generating' }">
      <template v-if="mobile && record.summaryStatus === 'generating'">
        <strong class="history-room-notes-pending-title">{{ t('HistoryRoom.Notes') }}</strong>
        <span class="history-room-notes-status" role="status">{{ t('HistoryRoom.Generating') }}</span>
      </template>
      <template v-else>
        <span class="history-room-notes-doc" aria-hidden="true">
          <IconMinutes :size="mobile ? 20 : 22" />
        </span>
        <h3 class="history-room-notes-title">
          {{ t('HistoryRoom.Notes') }}
        </h3>
        <span v-if="record.summaryStatus === 'ready'" class="history-room-notes-ai">
          <svg class="history-room-notes-ai-icon" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 1C9 6 10 7 15 8C10 9 9 10 8 15C7 10 6 9 1 8C6 7 7 6 8 1Z" />
          </svg>
          <span>{{ t('HistoryRoom.AIGenerated') }}</span>
        </span>
        <span v-else-if="record.summaryStatus === 'generating'" class="history-room-notes-status" role="status">
          {{ t('HistoryRoom.Generating') }}
        </span>
        <div v-if="record.summaryStatus === 'ready'" class="history-room-notes-actions">
          <TUITooltip
            :content="copied ? t('Summary.Copied') : t('Summary.Copy')"
            placement="bottom"
            :disabled="mobile"
          >
            <TUICopyButton
              class="history-room-notes-action"
              size="lg"
              :copied="copied"
              :disabled="!content"
              @click="copySummary"
            />
          </TUITooltip>
          <TUITooltip
            :content="t('Summary.Export')"
            placement="bottom"
            :disabled="mobile"
          >
            <button
              type="button"
              class="history-room-notes-action"
              :aria-label="t('Summary.Export')"
              :disabled="!content"
              @click="downloadSummary"
            >
              <IconSave :size="18" />
            </button>
          </TUITooltip>
        </div>
      </template>
    </header>

    <div v-if="record.summaryStatus === 'ready'" class="history-room-notes-scroll">
      <SummaryContent :content="content" :mobile="mobile" />
    </div>

    <div v-else-if="record.summaryStatus === 'generating'" class="history-room-notes-loading">
      <section
        v-for="(section, sectionIndex) in SKELETON_SECTIONS"
        :key="sectionIndex"
        class="summary-skeleton-section"
        :style="{ '--sk-delay': section.delay }"
      >
        <div class="summary-skeleton-head">
          <i class="summary-skeleton-bar" />
          <span class="summary-skeleton-title" :style="{ width: section.titleWidth }" />
        </div>
        <div class="summary-skeleton-card">
          <div
            v-for="(lineWidth, lineIndex) in section.lines"
            :key="lineIndex"
            class="summary-skeleton-row"
          >
            <i v-if="section.bulleted" class="summary-skeleton-dot" />
            <span class="summary-skeleton-line" :style="{ width: lineWidth }" />
          </div>
        </div>
      </section>
    </div>

    <div v-else class="history-room-notes-empty" role="status">
      <IconMinutesEmpty class="history-room-notes-empty-art" />
      <p class="history-room-notes-empty-title">
        {{ t('HistoryRoom.NoNotes') }}
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import {
  IconMinutes,
  IconMinutesEmpty,
  IconSave,
  TUICopyButton,
  TUIToast,
  TUITooltip,
  t,
  useCopyFeedback,
} from '../../../base';
import SummaryContent from '../../Summary/Summary/SummaryContent.vue';
import { exportSummary, summaryDownloadText } from '../../Summary/exportSummary';
import { formatDurationToClock } from '../../../utils/formatTimestamp';
import {
  formatHistoryRoomDate,
  formatHistoryRoomTimeRange,
  type HistoryRoomRecord,
} from '../useHistoryRoomState';

const SKELETON_SECTIONS = [
  { delay: '0s', titleWidth: '64px', bulleted: false, lines: ['100%', '74%', '55%'] },
  { delay: '0.22s', titleWidth: '88px', bulleted: true, lines: ['100%', '74%', '55%', '68%'] },
  { delay: '0.44s', titleWidth: '72px', bulleted: true, lines: ['100%', '62%', '78%'] },
] as const;

const props = defineProps<{
  record: HistoryRoomRecord;
  content: string;
  mobile?: boolean;
}>();

const { copiedKeys, isCopyFailed, copy } = useCopyFeedback(() => props.record.id);
const copied = computed(() => copiedKeys.has('history-room-summary'));

watch(isCopyFailed, (failed) => {
  if (failed) {
    TUIToast.error(t('Summary.CopyFailed'));
  }
});

function buildDownloadText(): string {
  const dateRange = `${formatHistoryRoomDate(props.record)} ${formatHistoryRoomTimeRange(props.record)}`;
  const duration = t('Summary.Duration', {
    time: formatDurationToClock(Math.max(1000, props.record.endTime - props.record.startTime)),
  });
  const attendees = t('Summary.Attendees', { count: props.record.totalCount });
  const meta = [dateRange, duration, attendees].filter(Boolean).join(' · ');
  return summaryDownloadText(props.record.roomName, props.content, meta);
}

async function copySummary() {
  if (!props.content) {
    return;
  }
  await copy('history-room-summary', buildDownloadText());
  if (copied.value && props.mobile) {
    TUIToast.success(t('Summary.Copied'));
  }
}

function downloadSummary() {
  if (!props.content) {
    return;
  }
  exportSummary(props.record.roomName, buildDownloadText());
}
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as mixins;
@use '../../Summary/mixin' as *;

.history-room-notes {
  --notes-pad: 24px;
  --notes-line: color-mix(in srgb, var(--rk-text-primary) 8%, var(--rk-bg-surface));

  @include summary-column;

  min-width: 0;
  min-height: 0;
  padding: 0 var(--notes-pad) var(--notes-pad);
  overflow: hidden;
  background: var(--rk-bg-surface);
  border-radius: var(--rk-radius-lg);
}

.history-room-notes.has-wash {
  background:
    linear-gradient(
      155deg,
      color-mix(in srgb, var(--rk-brand) 4.5%, transparent),
      color-mix(in srgb, var(--rk-brand) 1.8%, transparent) 115px,
      transparent 255px
    )
    var(--rk-bg-surface);
}

.history-room-notes.is-mobile {
  --notes-pad: 16px;
  --notes-line: var(--rk-border);

  padding: 0 16px 18px;
  overflow: visible;
}

.history-room-notes-bar {
  @include summary-row(10px);

  flex: none;
  padding: 20px var(--notes-pad) 16px;
  margin-inline: calc(-1 * var(--notes-pad));
  border-bottom: 1px solid var(--notes-line);
}

.history-room-notes.is-mobile .history-room-notes-bar {
  gap: 6px;
  padding: 12px 16px;
}

.history-room-notes-bar.is-pending-mobile {
  justify-content: space-between;
  padding: 16px 0 0;
  margin-inline: 0;
  border-bottom: 0;
}

.history-room-notes-pending-title {
  font-size: 16px;
  font-weight: 600;
}

.history-room-notes-doc {
  @include summary-centered-box(34px, var(--rk-radius-md));

  color: var(--rk-brand);
  background: var(--rk-brand-soft);
}

.history-room-notes.is-mobile .history-room-notes-doc {
  width: 28px;
  height: 28px;
}

.history-room-notes-title {
  margin: 0;
  font-size: var(--rk-fs-xl);
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.02em;
}

.history-room-notes.is-mobile .history-room-notes-title {
  font-size: 16px;
}

.history-room-notes-ai {
  @include summary-row(4px, inline-flex);

  flex: none;
  height: 22px;
  padding-inline: 8px;
  font-size: var(--rk-fs-sm);
  font-weight: 500;
  line-height: 18px;
  color: #2b6bff;
  background: color-mix(in srgb, currentcolor 10%, var(--rk-bg-surface));
  border-radius: 6px;
}

.history-room-notes.is-mobile .history-room-notes-ai {
  line-height: 16px;
}

.history-room-notes-ai-icon {
  flex: none;
  width: 12px;
  height: 12px;
}

:global(.rk-root[data-rk-theme='dark']) .history-room-notes-ai {
  color: color-mix(in srgb, var(--rk-brand) 65%, var(--rk-text-primary));
}

.history-room-notes-status {
  margin-inline-start: auto;
  font-size: var(--rk-fs-sm);
  color: var(--rk-text-secondary);
}

.history-room-notes-actions {
  @include summary-row(8px);

  flex: none;
  margin-inline-start: auto;
}

.history-room-notes-action {
  @include mixins.icon-button(34px);

  color: var(--rk-text-primary);
  background: color-mix(in srgb, var(--rk-text-primary) 6%, transparent);
  border-radius: var(--rk-radius-md);
  transition: background-color 0.15s ease;

  &:disabled {
    cursor: not-allowed;
    opacity: var(--rk-disabled-opacity);
  }

  &:hover:not(:disabled) {
    background: color-mix(in srgb, var(--rk-text-primary) 11%, transparent);
  }
}

.history-room-notes-scroll,
.history-room-notes-loading {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.history-room-notes-scroll {
  overscroll-behavior: contain;
}

.history-room-notes-loading {
  padding-top: 16px;
}

.history-room-notes.is-mobile .history-room-notes-scroll,
.history-room-notes.is-mobile .history-room-notes-loading {
  overflow: visible;
}

@include summary-skeleton;

.history-room-notes-empty {
  @include mixins.panel-empty-state;
}

.history-room-notes-empty-art {
  @include mixins.panel-empty-art;
}

.history-room-notes-empty-title {
  @include mixins.panel-empty-title;
}
</style>
