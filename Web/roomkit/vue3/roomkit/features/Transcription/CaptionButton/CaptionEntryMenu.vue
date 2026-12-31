<template>
  <div class="caption-entry-menu">
    <template v-for="(item, index) in items" :key="item.command ?? `sep-${index}`">
      <TUIDropdownSeparator v-if="item.divider" />
      <TUIDropdownItem
        v-else
        class="caption-entry-menu-item"
        :command="item.command"
      >
        <component :is="item.icon" :size="14" />
        <span class="caption-entry-menu-label">{{ item.label }}</span>
      </TUIDropdownItem>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { TUIDropdownItem, TUIDropdownSeparator } from '../../../base';
import { useCaptionEntryMenu } from './useCaptionEntryMenu';

const props = defineProps<{
  transcriptOpen: boolean;
}>();

const { items } = useCaptionEntryMenu(
  () => props.transcriptOpen,
  () => {},
);
</script>

<style scoped lang="scss">
.caption-entry-menu {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: max-content;
}

.caption-entry-menu-item {
  gap: 8px;
}

.caption-entry-menu-label {
  white-space: nowrap;
}
</style>

<style lang="scss">
.rk-dropdown:has(.caption-entry-menu) {
  box-sizing: border-box;
  width: max-content;
  min-width: 0;
}
</style>
