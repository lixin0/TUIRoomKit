<template>
  <div class="live-summary" :class="{ 'is-mobile': mobile }">
    <div
      class="live-summary-body"
      :class="{
        'has-content': hasContent,
        'is-generating': isGenerating,
        'is-refreshing': refreshPhase === 'dissolving',
        'is-updated': refreshPhase === 'revealing',
      }"
    >
      <div class="live-summary-sweep" />
      <div class="live-summary-scroll">
        <div class="live-summary-stage">
          <SummaryContent v-if="hasContent" :content="displayedContent" class="live-summary-content" in-meeting />
          <div v-else-if="isGenerating">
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
          <div v-else class="live-summary-empty">
            <IconMinutesEmpty class="live-summary-empty-icon" />
            <p class="live-summary-empty-title">
              {{ t('Summary.NoContent') }}
            </p>
          </div>
        </div>
      </div>

      <div v-if="isGenerating" class="live-summary-status-dock">
        <div class="live-summary-status-capsule">
          <div class="live-summary-status-content">
            <IconLiveMinutes class="live-summary-status-icon" :size="14" />
            <span class="live-summary-status-label">{{ t('Summary.GeneratingLabel') }}</span>
            <template v-if="updatedText">
              <span class="live-summary-status-sep">·</span>
              <span class="live-summary-status-updated">{{ updatedText }}</span>
            </template>
            <i class="live-summary-status-dot" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { IconLiveMinutes, IconMinutesEmpty, t } from '../../../base';
import SummaryContent from '../Summary/SummaryContent.vue';
import { parseSummaryMarkdown } from '../parseSummaryMarkdown';
import { useSummaryState } from '../useSummaryState';

defineProps<{
  mobile?: boolean;
}>();

const DISSOLVE_MS = 240;
const REVEAL_MS = 640;

const SKELETON_SECTIONS = [
  { delay: '0s', titleWidth: '64px', bulleted: false, lines: ['100%', '74%', '55%'] },
  { delay: '0.22s', titleWidth: '88px', bulleted: true, lines: ['100%', '74%', '55%', '68%'] },
  { delay: '0.44s', titleWidth: '72px', bulleted: true, lines: ['100%', '62%', '78%'] },
] as const;

const {
  isSummaryOn,
  isSummaryStarting,
  summaryUpdatedAt,
  summary,
} = useSummaryState();

const displayedContent = ref(summary.value.content);
const refreshPhase = ref<'idle' | 'dissolving' | 'revealing'>('idle');
let swapTimer: ReturnType<typeof setTimeout> | undefined;
let settleTimer: ReturnType<typeof setTimeout> | undefined;

const hasContent = computed(() => parseSummaryMarkdown(displayedContent.value).length > 0);
const isGenerating = computed(() => isSummaryOn.value || isSummaryStarting.value);

watch(summary, (next) => {
  clearTimeout(swapTimer);
  clearTimeout(settleTimer);
  if (!next.content) {
    refreshPhase.value = 'idle';
    displayedContent.value = '';
    return;
  }
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    refreshPhase.value = 'idle';
    displayedContent.value = next.content;
    return;
  }
  refreshPhase.value = 'dissolving';
  swapTimer = setTimeout(() => {
    displayedContent.value = next.content;
    refreshPhase.value = 'revealing';
    settleTimer = setTimeout(() => {
      refreshPhase.value = 'idle';
    }, REVEAL_MS);
  }, DISSOLVE_MS);
});

watch(isSummaryOn, (on) => {
  if (!on) {
    clearTimeout(swapTimer);
    clearTimeout(settleTimer);
    refreshPhase.value = 'idle';
    displayedContent.value = summary.value.content;
  }
});

const updatedText = computed(() => (
  summaryUpdatedAt.value ? t('Summary.LastUpdated', { time: summaryUpdatedAt.value }) : ''
));

onBeforeUnmount(() => {
  clearTimeout(swapTimer);
  clearTimeout(settleTimer);
});
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as mixins;
@use '../mixin' as *;

.live-summary,
.live-summary-body,
.live-summary-scroll {
  @include summary-column;

  flex: 1 1 0;
  min-height: 0;
}

.live-summary {
  --live-summary-surface: var(--rk-bg-surface);

  height: 100%;
  background: var(--live-summary-surface);
}

.live-summary.is-mobile {
  --live-summary-surface: var(--rk-h5-popup-bg, var(--rk-bg-surface));

  background: transparent;
}

.live-summary-body {
  position: relative;
  overflow: hidden;
}

.live-summary-sweep {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    transparent 0%,
    color-mix(in srgb, var(--rk-brand) 10%, transparent) 45%,
    color-mix(in srgb, var(--rk-brand) 16%, transparent) 55%,
    transparent 100%
  );
  opacity: 0;
}

.live-summary-scroll {
  padding: 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.live-summary.is-mobile .live-summary-scroll {
  padding-top: 4px;
}

.live-summary-body.has-content .live-summary-scroll {
  padding-top: 0;
}

.live-summary-body.is-generating .live-summary-scroll {
  padding-bottom: 92px;
}

.live-summary-status-dock {
  position: absolute;
  inset-inline: 0;
  bottom: 0;
  z-index: 3;
  padding: 20px 16px 16px;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    transparent 0%,
    color-mix(in srgb, var(--live-summary-surface) 88%, transparent) 42%,
    var(--live-summary-surface) 100%
  );
}

.live-summary.is-mobile .live-summary-status-dock {
  padding-bottom: 8px;
}

.live-summary-status-capsule {
  position: relative;
  padding: 1px;
  overflow: hidden;
  border-radius: var(--rk-radius-pill);
  box-shadow:
    0 6px 16px -2px color-mix(in srgb, var(--rk-brand) 10%, transparent),
    0 2px 6px rgba(0, 0, 0, 0.05);

  &::before {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 120%;
    aspect-ratio: 1;
    content: '';
    background: conic-gradient(
      from 0deg,
      color-mix(in srgb, var(--rk-brand) 26%, transparent) 0deg,
      color-mix(in srgb, var(--rk-brand) 82%, transparent) 72deg,
      color-mix(in srgb, var(--rk-brand) 28%, transparent) 162deg,
      color-mix(in srgb, var(--rk-brand) 74%, transparent) 252deg,
      color-mix(in srgb, var(--rk-brand) 26%, transparent) 360deg
    );
    transform: translate(-50%, -50%);
  }
}

.live-summary-status-content {
  @include summary-row(8px);

  position: relative;
  min-height: 40px;
  padding: 0 16px 0 14px;
  font-size: 13px;
  line-height: 1.3;
  background: var(--live-summary-surface);
  border-radius: inherit;
}

.live-summary-status-label,
.live-summary-status-sep {
  flex: none;
}

.live-summary-status-icon {
  color: var(--rk-brand);

  :deep(svg) {
    overflow: visible;
  }

  :deep(path) {
    transform-box: fill-box;
    transform-origin: center;
  }
}

.live-summary-status-label {
  font-weight: 500;
  white-space: nowrap;
}

.live-summary-status-sep {
  margin-inline: -2px;
  color: var(--rk-text-tertiary);
}

.live-summary-status-updated {
  @include mixins.ellipsis;

  font-variant-numeric: tabular-nums;
  color: var(--rk-text-secondary);
}

.live-summary-status-dot {
  @include summary-bullet-dot(6px);

  position: relative;
  flex: none;
  margin-inline-start: auto;
  background: var(--rk-brand);

  &::after {
    position: absolute;
    inset: 0;
    content: '';
    background: inherit;
    border-radius: inherit;
  }
}

.live-summary-stage {
  @include summary-column;

  flex: 1 1 auto;
}

.live-summary-empty {
  @include mixins.panel-empty-state;
}

.live-summary-empty-icon {
  @include mixins.panel-empty-art;
}

.live-summary-empty-title {
  @include mixins.panel-empty-title;
}

.live-summary.is-mobile .live-summary-empty-title {
  @include mixins.panel-empty-title-mobile;
}

@include summary-skeleton;

@media (prefers-reduced-motion: no-preference) {
  .live-summary-stage {
    transition:
      opacity 0.24s ease,
      transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
      filter 0.24s ease;
  }

  .live-summary-body.is-refreshing .live-summary-stage {
    filter: blur(1.5px);
    opacity: 0.14;
    transform: translateY(-3px) scale(0.992);
  }

  .live-summary-body.is-updated .live-summary-sweep {
    animation: live-summary-sweep-pass 0.64s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .live-summary-body.is-updated .live-summary-content {
    animation: live-summary-doc-reveal 0.44s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .live-summary-status-capsule::before {
    animation: live-summary-border-spin 4.4s linear infinite;
  }

  .live-summary-body.is-generating .live-summary-status-icon :deep(path) {
    animation: live-summary-twinkle-main 2.4s ease-in-out infinite;
  }

  .live-summary-body.is-generating .live-summary-status-icon :deep(path + path) {
    animation-name: live-summary-twinkle-sub;
    animation-delay: -1.1s;
  }

  .live-summary-status-dot::after {
    animation: live-summary-dot-ring 1.5s ease-out infinite;
  }
}

@keyframes live-summary-border-spin {
  to {
    transform: translate(-50%, -50%) rotate(360deg);
  }
}

@keyframes live-summary-twinkle-main {
  0%,
  100% {
    opacity: 0.88;
    transform: scale(0.92);
  }

  50% {
    opacity: 1;
    transform: scale(1.06);
  }
}

@keyframes live-summary-twinkle-sub {
  0%,
  100% {
    opacity: 0.42;
    transform: scale(0.76);
  }

  50% {
    opacity: 0.95;
    transform: scale(1.14);
  }
}

@keyframes live-summary-dot-ring {
  0% {
    opacity: 0.7;
    transform: scale(1);
  }

  70%,
  100% {
    opacity: 0;
    transform: scale(4);
  }
}

@keyframes live-summary-sweep-pass {
  0% {
    opacity: 0;
    transform: translateY(-90%);
  }

  25% {
    opacity: 1;
  }

  100% {
    opacity: 0;
    transform: translateY(95%);
  }
}

@keyframes live-summary-doc-reveal {
  from {
    filter: blur(1.5px);
    opacity: 0;
    transform: translateY(6px);
  }
}
</style>
