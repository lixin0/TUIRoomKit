<template>
  <div class="video-effect-settings">
    <CameraPreview v-model:previewing="isPreviewing" />

    <TUITabs v-model="panel">
      <TUITabPane value="background" :label="t('VirtualBackground.Title')" keep-alive>
        <VirtualBackgroundSettings :preview-ready="isPreviewing" />
      </TUITabPane>
      <TUITabPane value="beauty" :label="t('Beauty.Title')" keep-alive>
        <BeautySettings :preview-ready="isPreviewing" />
      </TUITabPane>
    </TUITabs>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { TUITabPane, TUITabs, t } from '../../../base';
import CameraPreview from '../../Device/VideoSettings/CameraPreview.vue';
import BeautySettings from '../../VideoEffect/BeautySettings/BeautySettings.vue';
import VirtualBackgroundSettings from '../../VideoEffect/VirtualBackgroundSettings/VirtualBackgroundSettings.vue';

defineOptions({ name: 'VideoEffectSettings' });

type EffectPanel = 'background' | 'beauty';

const panel = ref<EffectPanel>('background');
const isPreviewing = ref(false);
</script>
