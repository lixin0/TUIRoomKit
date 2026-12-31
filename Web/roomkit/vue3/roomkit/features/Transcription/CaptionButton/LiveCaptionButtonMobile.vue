<template>
  <ToolbarButtonMobile
    :label="t('AITools.Entry')"
    :active="false"
    :running="isCaptionShown"
    @click="toggleLiveCaptions"
  >
    <IconLiveCaption :size="20" />
  </ToolbarButtonMobile>
</template>

<script setup lang="ts">
import { IconLiveCaption, t } from '../../../base';
import ToolbarButtonMobile from '../../../layouts/ToolbarButtonMobile/ToolbarButtonMobile.vue';
import { useASRState } from '../useASRState';

const { isCaptionShown, toggleLiveCaptions } = useASRState();
</script>
