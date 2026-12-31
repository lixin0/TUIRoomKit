<template>
  <Teleport v-if="host" :to="host">
    <div
      v-if="record"
      class="history-room-detail-layer"
      :class="{ 'is-compact': isCompact }"
      :style="{ zIndex }"
      @click.self="isCompact && emit('close')"
    >
      <div
        ref="panelRef"
        class="history-room-detail"
        :class="{ 'is-compact': isCompact, 'is-summary-only': !isCompact }"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        tabindex="-1"
      >
        <header class="history-room-detail-header">
          <button
            type="button"
            class="history-room-detail-back"
            :aria-label="t(isCompact ? 'HistoryRoom.Close' : 'Schedule.Back')"
            @click="emit('close')"
          >
            <IconClose v-if="isCompact" :size="18" />
            <IconArrowRight v-else class="history-room-detail-back-icon" :size="16" />
          </button>
          <div class="history-room-detail-heading">
            <h1 :id="titleId" :title="record.roomName">
              {{ record.roomName }}
            </h1>
            <span class="history-room-detail-tag">{{ t('HistoryRoom.Ended') }}</span>
          </div>
        </header>

        <div class="history-room-detail-layout">
          <div class="history-room-detail-left">
            <HistoryRoomInfo :record="record" :summary-only="!isCompact" />
          </div>
          <HistoryRoomSummary
            v-if="!isCompact"
            class="history-room-detail-right"
            :record="record"
            :content="record.summaryContent ?? ''"
          />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  IconArrowRight,
  IconClose,
  t,
  useModality,
  useOverlay,
} from '../../../base';
import { useHistoryRoomState } from '../useHistoryRoomState';
import HistoryRoomInfo from './HistoryRoomInfo.vue';
import HistoryRoomSummary from './HistoryRoomSummary.vue';

const props = defineProps<{
  recordId: string;
}>();

const emit = defineEmits<{
  close: [];
}>();

const titleId = `rk-history-room-title-${Math.random().toString(36).slice(2)}`;
const panelRef = ref<HTMLElement | null>(null);
const { useHistoryRoomDetail } = useHistoryRoomState();
const record = useHistoryRoomDetail(() => props.recordId);
const isOpen = computed(() => Boolean(record.value));
const isCompact = computed(() => record.value?.summaryStatus === 'none');

const { host, zIndex, ctx } = useOverlay({
  lane: 'dialog',
  open: isOpen,
  closeOnOutside: false,
  closeOnEsc: true,
  modal: true,
  onClose: () => emit('close'),
}, [panelRef]);

useModality(isOpen, panelRef, ctx?.root);
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as mixins;
@use '../../Summary/mixin' as *;
@use '../mixin' as *;

.history-room-detail-layer {
  position: absolute;
  inset: 0;
  display: flex;
  pointer-events: auto;
}

.history-room-detail-layer.is-compact {
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.32);
}

.history-room-detail {
  --history-room-pad: clamp(16px, 1.67vw, 24px);
  --history-room-gutter: clamp(16px, 2.23vw, 32px);
  --history-room-header-height: 64px;
  --history-room-muted: color-mix(in srgb, var(--rk-text-primary) 3%, var(--rk-bg-surface));
  --history-room-line: color-mix(in srgb, var(--rk-text-primary) 8%, var(--rk-bg-surface));

  @include summary-column;

  width: 100%;
  height: 100%;
  font-size: 14px;
  line-height: 1.5;
  background: var(--rk-bg-page);
  outline: none;
}

.history-room-detail.is-compact {
  --history-room-gutter: 24px;

  width: min(480px, calc(100vw - 32px));
  height: fit-content;
  max-height: calc(100dvh - 32px);
  overflow: hidden;
  background: var(--rk-bg-surface);
  border-radius: 16px;
  box-shadow: var(--rk-shadow-dialog);
}

.history-room-detail-header {
  @include summary-row(12px);

  flex: none;
  min-height: var(--history-room-header-height);
  padding: 10px var(--history-room-gutter);
  background: var(--rk-bg-surface);
  border-bottom: 1px solid var(--history-room-line);
}

.history-room-detail-back {
  @include mixins.icon-button(38px);

  color: var(--rk-text-secondary);
  background: var(--history-room-muted);
  border-radius: 12px;
  transition: background-color 0.15s ease, color 0.15s ease;

  &:hover {
    color: var(--rk-text-primary);
    background: var(--rk-bg-hover);
  }
}

.history-room-detail-back-icon {
  transform: rotate(180deg);
}

.history-room-detail.is-compact .history-room-detail-back {
  order: 1;
  width: 32px;
  height: 32px;
  margin-inline-end: -8px;
  background: transparent;
  border-radius: 8px;
}

.history-room-detail-heading {
  @include summary-row(10px);

  flex: 1;
  min-width: 0;

  h1 {
    @include mixins.ellipsis;

    margin: 0;
    font-size: 20px;
    font-weight: 600;
  }
}

.history-room-detail-tag {
  @include history-room-status-tag(var(--history-room-muted));
}

.history-room-detail-layout {
  display: grid;
  flex: 1;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr);
  gap: var(--history-room-pad);
  min-height: 0;
  padding: 20px var(--history-room-gutter) 24px;
  overflow: auto;
}

.history-room-detail.is-compact .history-room-detail-layout {
  display: block;
  padding: 0;
}

.history-room-detail-left {
  min-width: 0;
}

.history-room-detail-right {
  min-height: 0;
}

@media (width > 880px) {
  .history-room-detail.is-summary-only {
    --history-room-info-width: clamp(320px, 35vw, 360px);
    --history-room-notes-max: 672px;
    --history-room-gutter: max(24px, (100% - var(--history-room-info-width) - var(--history-room-pad) - var(--history-room-notes-max)) / 2);
  }

  .history-room-detail.is-summary-only .history-room-detail-layout {
    grid-template-columns: var(--history-room-info-width) minmax(0, 1fr);
  }

  .history-room-detail.is-summary-only .history-room-detail-left {
    align-self: start;
  }
}

@media (width <= 880px) {
  .history-room-detail:not(.is-compact) .history-room-detail-layout {
    display: flex;
    flex-direction: column;
  }

  .history-room-detail-right {
    flex: none;
    height: 70vh;
  }
}
</style>
