<template>
  <TUITooltip
    :content="tooltip"
    placement="bottom"
    :disabled="!tooltip || mobile"
  >
    <div
      data-status-chip
      class="topbar-status-button"
      :class="{
        'is-mobile': mobile,
        'is-compact': compact,
        'is-danger': tone === 'danger',
        'is-clickable': clickable,
        'is-dot': !$slots.icon,
        'is-short-label': shortLabel,
      }"
      @click="clickable && emit('click')"
    >
      <span ref="indicatorRef" class="topbar-status-button-indicator">
        <slot name="icon">
          <span class="topbar-status-button-dot" />
        </slot>
      </span>
      <span class="topbar-status-button-label">{{ label }}</span>
    </div>
  </TUITooltip>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { TUITooltip } from '../../base';

withDefaults(defineProps<{
  label: string;
  tooltip?: string;
  tone?: 'brand' | 'danger';
  mobile?: boolean;
  compact?: boolean;
  clickable?: boolean;
  shortLabel?: boolean;
}>(), {
  tooltip: '',
  tone: 'brand',
  mobile: false,
  compact: false,
  clickable: true,
  shortLabel: false,
});

const emit = defineEmits<{
  click: [];
}>();

const indicatorRef = ref<HTMLElement | null>(null);

// Align pulse to the document timeline so recording, summary, and transcription buttons breathe in phase.
onMounted(() => {
  requestAnimationFrame(() => {
    for (const animation of indicatorRef.value?.getAnimations?.() ?? []) {
      animation.startTime = 0;
    }
  });
});
</script>

<style scoped lang="scss">
.topbar-status-button {
  box-sizing: border-box;
  display: inline-flex;
  flex-shrink: 0;
  gap: 5px;
  align-items: center;
  height: 22px;
  padding: 0 8px 0 6px;
  font-size: var(--rk-fs-sm);
  font-weight: 600;
  line-height: 1;
  color: var(--rk-brand);
  white-space: nowrap;
  cursor: default;
  user-select: none;
  background: var(--rk-brand-soft);
  border-radius: var(--rk-radius-pill);

  &.is-dot {
    gap: 6px;
    padding: 0 8px;
  }

  &.is-clickable {
    cursor: pointer;

    &:hover {
      background: color-mix(in srgb, var(--rk-brand) 22%, transparent);
    }
  }

  &.is-danger {
    color: var(--rk-danger);
    background: color-mix(in srgb, var(--rk-danger) 14%, transparent);

    &.is-clickable:hover {
      background: color-mix(in srgb, var(--rk-danger) 22%, transparent);
    }
  }

  &.is-compact {
    justify-content: center;
    width: 26px;
    padding-inline: 0;
  }
}

.topbar-status-button.is-compact .topbar-status-button-label {
  display: none;
}

.topbar-status-button.is-mobile {
  position: relative;
  gap: 4px;
  height: 18px;
  padding: 0 6px 0 5px;
  font-size: 11px;
  -webkit-tap-highlight-color: transparent;

  &::after {
    position: absolute;
    inset: -7px 0;
    content: '';
  }

  &.is-short-label {
    font-weight: 700;
    letter-spacing: 0.03em;
  }

  &.is-clickable:hover {
    background: var(--rk-brand-soft);
  }

  &.is-danger.is-clickable:hover {
    background: color-mix(in srgb, var(--rk-danger) 14%, transparent);
  }

  &.is-danger.is-clickable:active {
    background: color-mix(in srgb, var(--rk-danger) 22%, transparent);
  }

  &.is-compact {
    width: 24px;
    padding-inline: 0;
  }
}

.topbar-status-button-indicator {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  animation: status-indicator-pulse 2.8s ease-in-out infinite;

  @keyframes status-indicator-pulse {
    50% { opacity: 0.68; }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}

.topbar-status-button-dot {
  width: 6px;
  height: 6px;
  background: currentcolor;
  border-radius: 50%;
}

.topbar-status-button.is-mobile .topbar-status-button-dot {
  width: 5px;
  height: 5px;
}
</style>
