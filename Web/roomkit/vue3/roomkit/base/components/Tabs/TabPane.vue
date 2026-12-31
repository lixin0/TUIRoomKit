<template>
  <template v-if="keepAlive || active">
    <TUITabExtra v-if="$slots.extra && active">
      <slot name="extra" />
    </TUITabExtra>
    <div
      v-show="!keepAlive || active"
      class="rk-tab-pane"
      role="tabpanel"
    >
      <slot />
    </div>
  </template>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, toRef } from 'vue';
import TUITabExtra from './TabExtra.vue';
import { tabsKey } from './types';

defineOptions({ name: 'TUITabPane' });

const props = withDefaults(defineProps<{
  value: string;
  label: string;
  keepAlive?: boolean;
}>(), {
  keepAlive: false,
});

const ctx = inject(tabsKey, null);
const active = computed(() => ctx?.modelValue.value === props.value);

ctx?.register({
  value: props.value,
  label: toRef(props, 'label'),
});

onBeforeUnmount(() => {
  ctx?.unregister(props.value);
});
</script>

<style scoped lang="scss">
.rk-tab-pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
</style>
