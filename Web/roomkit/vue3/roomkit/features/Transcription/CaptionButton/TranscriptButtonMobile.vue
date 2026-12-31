<template>
  <ToolbarButtonMobile
    :label="t('AITools.RealtimeMessageList')"
    :active="transcriptOpen"
    :running="asrOn"
    @click="handleClick"
  >
    <IconSpeechToText :size="20" />
  </ToolbarButtonMobile>
</template>

<script setup lang="ts">
import { IconSpeechToText, t } from '../../../base';
import ToolbarButtonMobile from '../../../layouts/ToolbarButtonMobile/ToolbarButtonMobile.vue';
import { useASRState } from '../useASRState';

const props = defineProps<{
  transcriptOpen?: boolean;
}>();

const emit = defineEmits<{
  toggle: [];
}>();

const { asrOn, ensureASRStarted } = useASRState();

function handleClick() {
  const opening = !props.transcriptOpen;
  emit('toggle');
  if (opening) {
    ensureASRStarted();
  }
}
</script>
