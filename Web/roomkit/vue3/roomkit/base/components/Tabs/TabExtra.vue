<template>
  <Teleport :to="target || 'body'" :disabled="!target">
    <slot />
  </Teleport>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue';
import { tabsKey } from './types';

defineOptions({ name: 'TUITabExtra' });

const ctx = inject(tabsKey, null);
const target = computed(() => ctx?.extraTarget.value ?? null);
</script>
