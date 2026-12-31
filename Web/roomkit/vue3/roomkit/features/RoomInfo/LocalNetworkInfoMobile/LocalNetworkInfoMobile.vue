<template>
  <!-- Landscape opens the same popover as PC. Portrait keeps the bottom sheet. -->
  <LocalNetworkInfoPC v-if="orientation === Orientation.Landscape" show-when-unknown />

  <template v-else>
    <div
      class="local-network-info-mobile"
      :class="{ 'is-compact': compact }"
      tabindex="0"
      @click="isOpen = !isOpen"
      @keydown.enter.prevent="isOpen = !isOpen"
      @keydown.space.prevent="isOpen = !isOpen"
    >
      <NetworkSignalBars :level="displayStatus.level" :compact="compact" />
    </div>

    <TUIPopup v-model:open="isOpen" height="auto" :title="t(displayStatus.label)">
      <NetworkMetricList :network="networkStatus" large />
    </TUIPopup>
  </template>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Orientation, TUIPopup, t } from '../../../base';
import LocalNetworkInfoPC from '../LocalNetworkInfoPC/LocalNetworkInfoPC.vue';
import NetworkMetricList from '../LocalNetworkInfoPC/NetworkMetricList.vue';
import NetworkSignalBars from '../LocalNetworkInfoPC/NetworkSignalBars.vue';
import { STABLE_NETWORK_STATUS, useLocalNetworkStatus } from '../useQualityMonitor';

const props = withDefaults(defineProps<{
  /** Education H5 passes this. Conference leaves it portrait and keeps the sheet. */
  orientation?: Orientation;
  compact?: boolean;
}>(), {
  orientation: Orientation.Portrait,
  compact: false,
});

const networkStatus = useLocalNetworkStatus();

/**
 * The engine reports Unknown while nothing is published, which is the usual H5 entry
 * state with mic and camera off. The mobile topbar keeps the bars in place, so with
 * no report there is no sign of trouble to show.
 */
const displayStatus = computed(() => networkStatus.value.status ?? STABLE_NETWORK_STATUS);

const isOpen = ref(false);

watch(() => props.orientation, () => {
  isOpen.value = false;
});
</script>

<style scoped lang="scss">
.local-network-info-mobile {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  cursor: pointer;
  outline: none;

  &.is-compact {
    width: 20px;
    min-width: 0;
    margin: -2px;
  }
}
</style>
