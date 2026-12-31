<template>
  <div class="caption-overlay-mobile" @click="emit('open-settings')">
    <button
      class="caption-overlay-mobile-close"
      type="button"
      @click.stop="hideCaptionOverlay"
    >
      <IconCapCloseMobile :size="14" />
    </button>
    <Subtitle
      :caption-mode="captionDisplayMode"
      :pinned="false"
      variant="mobile"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IconCapCloseMobile } from '../../../base';
import { useASRState } from '../useASRState';
import { useSubtitleViewState } from '../useSubtitleViewState';
import Subtitle from './Subtitle.vue';
import { useSubtitleAutoHide } from './useSubtitleAutoHide';

const emit = defineEmits<{
  'open-settings': [];
}>();

const { hideCaptionOverlay, capViewOpen } = useSubtitleViewState();
const { asrOn, captionDisplayMode } = useASRState();

useSubtitleAutoHide(
  computed(() => asrOn.value && capViewOpen.value),
);
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as *;

.caption-overlay-mobile {
  position: absolute;
  right: 10px;
  bottom: 12px;
  left: 10px;
  z-index: 30;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.12s ease;
}

.caption-overlay-mobile:has(.cap-panel[style*='display: none']) {
  display: none;
}

.caption-overlay-mobile:active:not(:has(.caption-overlay-mobile-close:active)) {
  transform: scale(0.98);
}

.caption-overlay-mobile-close {
  @include icon-button(32px);

  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 2;
  color: rgba(255, 255, 255, 0.68);
  border-radius: 50%;
}

.caption-overlay-mobile-close:active {
  color: #fff;
  background: rgba(255, 255, 255, 0.16);
  transform: scale(0.94);
}

.caption-overlay-mobile-close::before {
  position: absolute;
  inset: -6px;
  content: '';
}
</style>
