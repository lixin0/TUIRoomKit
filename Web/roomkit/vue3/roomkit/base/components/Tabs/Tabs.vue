<template>
  <div class="rk-tabs" :class="`rk-tabs-${size}`">
    <div class="rk-tabs-header">
      <div class="rk-tabs-list" role="tablist">
        <button
          v-for="pane in panes"
          :key="pane.value"
          type="button"
          role="tab"
          class="rk-tabs-item"
          :class="{ 'is-active': pane.value === modelValue }"
          :aria-selected="pane.value === modelValue"
          @click="select(pane.value)"
        >
          {{ pane.label.value }}
        </button>
      </div>
      <div ref="extraRef" class="rk-tabs-extra">
        <slot name="extra" />
      </div>
    </div>
    <div class="rk-tabs-body">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, provide, ref, shallowRef } from 'vue';
import { tabsKey } from './types';
import type { TabPaneItem } from './types';

defineOptions({ name: 'TUITabs' });

const props = withDefaults(defineProps<{
  modelValue: string;
  size?: 'md' | 'lg';
}>(), {
  size: 'md',
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const panes = shallowRef<TabPaneItem[]>([]);
const extraRef = ref<HTMLElement | null>(null);

function register(pane: TabPaneItem) {
  const index = panes.value.findIndex(item => item.value === pane.value);
  if (index >= 0) {
    panes.value = panes.value.map((item, i) => (i === index ? pane : item));
  } else {
    panes.value = [...panes.value, pane];
  }
}

function unregister(value: string) {
  panes.value = panes.value.filter(item => item.value !== value);
}

provide(tabsKey, {
  modelValue: computed(() => props.modelValue),
  extraTarget: extraRef,
  register,
  unregister,
});

function select(value: string) {
  if (value !== props.modelValue) {
    emit('update:modelValue', value);
  }
}
</script>

<style scoped lang="scss">
.rk-tabs {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.rk-tabs-header {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--rk-border);
}

.rk-tabs-list {
  display: flex;
  align-items: center;
  min-width: 0;
}

.rk-tabs-extra {
  display: flex;
  flex: none;
  align-items: center;
}

.rk-tabs-extra:empty {
  display: none;
}

.rk-tabs-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.rk-tabs-md .rk-tabs-list {
  gap: 22px;
}

.rk-tabs-lg .rk-tabs-header {
  border-bottom-color: color-mix(in srgb, var(--rk-text-primary) 8%, transparent);
}

.rk-tabs-lg .rk-tabs-list {
  gap: 25px;
}

.rk-tabs-item {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 0;
  font: inherit;
  font-weight: 500;
  color: var(--rk-text-secondary);
  white-space: nowrap;
  appearance: none;
  cursor: pointer;
  background: transparent;
  border: 0;
  transition: color var(--rk-duration) var(--rk-ease);
}

.rk-tabs-item:focus-visible {
  border-radius: 6px;
  outline: 2px solid var(--rk-brand);
  outline-offset: -2px;
}

.rk-tabs-md .rk-tabs-item {
  height: 36px;
  padding: 0 2px 10px;
  font-size: var(--rk-fs-md);
}

.rk-tabs-lg .rk-tabs-item {
  height: 48px;
  font-size: var(--rk-fs-lg);
}

.rk-tabs-md .rk-tabs-item:hover {
  color: var(--rk-text-primary);
}

.rk-tabs-lg .rk-tabs-item:hover {
  color: var(--rk-brand);
}

.rk-tabs-md .rk-tabs-item.is-active {
  font-weight: 600;
  color: var(--rk-brand);
}

.rk-tabs-lg .rk-tabs-item.is-active {
  font-weight: 650;
  color: var(--rk-text-primary);
}

.rk-tabs-md .rk-tabs-item.is-active::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  content: '';
  background: var(--rk-brand);
}

.rk-tabs-lg .rk-tabs-item.is-active::after {
  position: absolute;
  bottom: -1px;
  left: 50%;
  width: 26px;
  height: 3px;
  content: '';
  background: var(--rk-brand);
  border-radius: 3px;
  transform: translateX(-50%);
}
</style>
