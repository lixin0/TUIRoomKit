<template>
  <div v-if="isPC && summaryView === 'notice'" class="summary-notice-card">
    <div class="summary-notice-head">
      <span class="summary-notice-badge">
        <IconMinutes :size="22" />
      </span>
      <div class="summary-notice-heading">
        <div class="summary-notice-ready">
          {{ t(summary.finished ? 'Summary.Ready' : 'Summary.GeneratingTitle') }}
        </div>
        <div class="summary-notice-room" :title="summaryRecord?.roomName">
          {{ summaryRecord?.roomName }}
        </div>
      </div>
      <button type="button" class="summary-notice-close" @click="summaryView = 'closed'">
        <IconClose :size="12" />
      </button>
    </div>
    <SummaryNoticeContent @view="handleView" />
  </div>

  <TUIPopup
    v-else-if="!isPC"
    :open="summaryView === 'notice'"
    height="auto"
    @update:open="value => !value && (summaryView = 'closed')"
  >
    <template #header>
      <span class="summary-notice-sheet-title">{{ t(summary.finished ? 'Summary.Ready' : 'Summary.GeneratingTitle') }}</span>
    </template>
    <SummaryNoticeContent @view="handleView" />
  </TUIPopup>
</template>

<script setup lang="ts">
import { getPlatform } from '@tencentcloud/universal-api';
import { IconClose, IconMinutes, TUIPopup, t } from '../../../base';
import { useSummaryState } from '../useSummaryState';
import SummaryNoticeContent from './SummaryNoticeContent.vue';

const emit = defineEmits<{
  view: [];
}>();

const isPC = getPlatform() === 'pc';

const {
  summary,
  summaryRecord,
  summaryView,
} = useSummaryState();

function handleView() {
  summaryView.value = 'closed';
  emit('view');
}
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as mixins;
@use '../mixin' as *;

.summary-notice-card {
  @include summary-column(14px);

  position: absolute;
  top: 68px;
  right: 12px;
  z-index: 40;
  width: 340px;
  padding: 16px;
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--rk-brand) 7%, transparent), transparent 72px),
    var(--rk-bg-surface);
  border: 1px solid color-mix(in srgb, var(--rk-text-primary) 6%, transparent);
  border-radius: 14px;
  box-shadow: var(--rk-shadow-dialog);
  animation: summary-notice-drop 0.24s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes summary-notice-drop {
  from {
    opacity: 0;
    transform: translateY(-12px);
  }
}

.summary-notice-head {
  @include summary-row(12px);
}

.summary-notice-badge {
  @include summary-centered-box(40px, 10px);

  color: var(--rk-brand);
  background: var(--rk-brand-soft);
}

.summary-notice-heading {
  flex: 1 1 auto;
  min-width: 0;
}

.summary-notice-ready {
  font-size: var(--rk-fs-lg);
  font-weight: 600;
  line-height: 24px;
}

.summary-notice-room {
  @include mixins.ellipsis;

  margin-top: 2px;
  font-size: var(--rk-fs-md);
  line-height: 20px;
  color: var(--rk-text-secondary);
}

.summary-notice-close {
  @include mixins.icon-button(24px);

  align-self: flex-start;
  margin: 0 -6px 0 0;
  color: var(--rk-text-tertiary);
  border-radius: var(--rk-radius-sm);

  &:hover {
    color: var(--rk-text-primary);
    background: var(--rk-bg-hover);
  }
}

.summary-notice-sheet-title {
  flex: 1;
  font-size: var(--rk-fs-lg);
  font-weight: 600;
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  .summary-notice-card {
    animation: none;
  }
}
</style>
