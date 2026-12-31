<template>
  <div class="rk-watermark">
    <slot />
    <div v-if="backgroundImage" class="rk-watermark-layer" :style="layerStyle" aria-hidden="true" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { CSSProperties } from 'vue';
import { useUIConfig } from '../../uiConfig';
import { createWatermarkSvgUrl } from './watermark';
import type { WatermarkFont } from './watermark';

defineOptions({ name: 'TUIWatermark' });

const { uiConfig } = useUIConfig();

const props = withDefaults(defineProps<{
  content?: string | string[];
  rotate?: number;
  gap?: [number, number];
  font?: WatermarkFont;
  maxWidth?: number;
  zIndex?: number;
}>(), {
  rotate: -50,
  zIndex: 30,
});

const backgroundImage = computed(() => createWatermarkSvgUrl({
  content: props.content,
  rotate: props.rotate,
  gap: props.gap,
  font: props.font,
  maxWidth: props.maxWidth,
  theme: uiConfig.theme,
}));

const layerStyle = computed<CSSProperties>(() => ({
  backgroundImage: backgroundImage.value || undefined,
  zIndex: props.zIndex,
}));
</script>

<style scoped lang="scss">
:where(.rk-watermark) {
  width: 100%;
  min-width: 0;
  height: 100%;
  min-height: 0;
}

.rk-watermark {
  position: relative;
  isolation: isolate;
}

.rk-watermark-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-repeat: repeat;
  border-radius: inherit;
}
</style>
