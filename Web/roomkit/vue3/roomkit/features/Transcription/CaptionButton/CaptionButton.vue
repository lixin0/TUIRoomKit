<template>
  <TUIDropdown
    v-model:open="menuOpen"
    trigger="click"
    placement="top"
    :offset="12"
    @command="command => menu.run(String(command))"
  >
    <ToolbarButtonPC
      :label="t('AITools.Entry')"
      :icon="IconSpeechToText"
      :active="active ?? transcriptOpen"
      :running="menu.asrOn.value"
      hide-menu
      :overflow-behavior="overflowBehavior"
    />
    <template #menu>
      <CaptionEntryMenu :transcript-open="transcriptOpen" />
    </template>
  </TUIDropdown>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { IconSpeechToText, TUIDropdown, t } from '../../../base';
import type { OverflowBehavior } from '../../../layouts/OverflowToolbarPC/overflowItem';
import ToolbarButtonPC from '../../../layouts/ToolbarButtonPC/ToolbarButtonPC.vue';
import CaptionEntryMenu from './CaptionEntryMenu.vue';
import { useCaptionEntryMenu } from './useCaptionEntryMenu';

const props = defineProps<{
  active?: boolean;
  transcriptOpen: boolean;
}>();

const emit = defineEmits<{
  'toggle-transcript': [];
}>();

const menuOpen = ref(false);
const menu = useCaptionEntryMenu(
  () => props.transcriptOpen,
  () => emit('toggle-transcript'),
);

const overflowBehavior = computed<OverflowBehavior>(() => ({
  submenu: {
    title: t('AITools.Entry'),
    items: menu.items.value,
    run: menu.run,
  },
}));
</script>
