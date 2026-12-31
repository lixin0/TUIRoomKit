<template>
  <div class="summary-notice-panel" :class="{ 'is-mobile': !isPC }">
    <div v-if="!isPC" class="summary-notice-title" :title="summaryRecord?.roomName">
      {{ summaryRecord?.roomName }}
    </div>
    <div v-if="summaryDate || noticeMeta" class="summary-notice-info">
      <div v-if="summaryDate" class="summary-notice-row">
        <IconCalendar :size="iconSize" color="var(--rk-text-tertiary)" />
        <span class="summary-notice-row-text">{{ summaryDate }}</span>
      </div>
      <div v-if="noticeMeta" class="summary-notice-row">
        <IconMembers :size="iconSize" color="var(--rk-text-tertiary)" />
        <span class="summary-notice-row-text">{{ noticeMeta }}</span>
      </div>
    </div>
    <div class="summary-notice-footer" :class="{ 'is-generating': !summary.finished }">
      <div class="summary-notice-actions">
        <button
          type="button"
          class="summary-notice-dismiss"
          @click="summaryView = 'closed'"
        >
          {{ t('Summary.Ignore') }}
        </button>
        <button
          type="button"
          class="summary-notice-open"
          @click="emit('view')"
        >
          {{ t('Summary.ViewShort') }}
        </button>
      </div>
      <div class="summary-notice-pending">
        <span>{{ t('Summary.GeneratingWait') }}</span>
        <span class="summary-notice-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getPlatform } from '@tencentcloud/universal-api';
import { computed } from 'vue';
import { IconCalendar, IconMembers, t } from '../../../base';
import { useSummaryState } from '../useSummaryState';

const emit = defineEmits<{
  view: [];
}>();

const isPC = getPlatform() === 'pc';
const iconSize = isPC ? 14 : 16;

const {
  summary,
  summaryRecord,
  summaryDate,
  summaryDuration,
  summaryAttendees,
  summaryView,
} = useSummaryState();

const noticeMeta = computed(() => {
  const roomID = summaryRecord.value?.roomID;
  const roomIDText = roomID ? `${t('Invitation.RoomID')} ${roomID}` : '';
  return [summaryAttendees.value, summaryDuration.value, roomIDText].filter(Boolean).join(' · ');
});
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as mixins;
@use '../mixin' as *;

.summary-notice-panel {
  @include summary-column(14px);

  min-width: 0;
}

.summary-notice-title {
  @include mixins.ellipsis;

  font-size: var(--rk-fs-lg);
  font-weight: 600;
  line-height: 20px;
}

.summary-notice-info {
  @include summary-column(6px);

  padding: 10px 12px;
  font-size: var(--rk-fs-sm);
  font-variant-numeric: tabular-nums;
  line-height: 18px;
  background: var(--rk-bg-muted);
  border-radius: 10px;
}

.summary-notice-row {
  @include summary-row(8px);

  min-width: 0;
}

.summary-notice-row-text {
  @include mixins.ellipsis;
}

.summary-notice-footer {
  display: grid;
  align-items: center;

  > * {
    grid-area: 1 / 1;
  }
}

.summary-notice-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.summary-notice-dismiss,
.summary-notice-open {
  @include summary-row(null, inline-flex);

  justify-content: center;
  height: 32px;
  padding: 0 12px;
  font: inherit;
  font-size: var(--rk-fs-sm);
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  border: 0;
  border-radius: 10px;
}

.summary-notice-dismiss {
  color: inherit;
  background: var(--rk-bg-muted);

  &:hover {
    background: var(--rk-bg-hover);
  }
}

.summary-notice-open {
  color: var(--rk-on-accent);
  background: var(--rk-brand);

  &:hover {
    background: var(--rk-brand-hover);
  }
}

.summary-notice-pending {
  @include summary-row;

  justify-content: flex-end;
  font-size: var(--rk-fs-md);
  line-height: 20px;
  color: var(--rk-text-tertiary);
  visibility: hidden;
}

.summary-notice-footer.is-generating {
  .summary-notice-actions {
    pointer-events: none;
    visibility: hidden;
  }

  .summary-notice-pending {
    visibility: visible;
  }
}

.summary-notice-panel.is-mobile {
  gap: 6px;
  padding: 4px 4px 20px;

  .summary-notice-info {
    gap: 8px;
    padding: 12px 14px;
    margin-top: 6px;
    font-size: var(--rk-fs-md);
    border-radius: 12px;
  }

  .summary-notice-footer {
    margin-top: 14px;
  }

  .summary-notice-actions {
    gap: 10px;
  }

  .summary-notice-dismiss,
  .summary-notice-open {
    flex: 1;
    height: 44px;
    padding: 0;
    font-size: var(--rk-fs-lg);
    transition: transform 0.12s ease, filter 0.12s ease;
  }

  .summary-notice-dismiss {
    font-weight: 500;
    background: var(--rk-option-hover);
  }

  .summary-notice-dismiss:active,
  .summary-notice-open:active {
    filter: brightness(0.95);
    transform: scale(0.98);
  }

  .summary-notice-pending {
    justify-content: center;
    font-size: var(--rk-fs-lg);
    text-align: center;
  }
}

.summary-notice-dots i {
  font-style: normal;
  animation: summary-notice-dot 1.2s infinite;

  &:nth-child(2) {
    animation-delay: 0.2s;
  }

  &:nth-child(3) {
    animation-delay: 0.4s;
  }
}

@keyframes summary-notice-dot {
  0%,
  20% {
    opacity: 0.2;
  }

  40%,
  100% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .summary-notice-panel.is-mobile {
    .summary-notice-dismiss,
    .summary-notice-open {
      transition: none;
    }
  }

  .summary-notice-dots i {
    animation: none;
  }
}
</style>
