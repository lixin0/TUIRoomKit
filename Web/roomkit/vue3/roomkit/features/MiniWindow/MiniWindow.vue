<template>
  <Teleport v-if="minimized" :disabled="!isPip" :to="container ?? 'body'">
    <div
      class="rk-root mini-window"
      :class="isPip ? 'mini-window-pip' : 'mini-window-floating'"
      :data-rk-theme="theme"
    >
      <div ref="picture" class="mini-window-picture">
        <!-- Info only: the tile chrome reads at this size, its more menu does not. -->
        <RoomViewPC v-if="!reuseStage" :layout-template="RoomLayoutTemplate.SingleLayout" :stage-stream="stageStream" hide-actions>
          <template #participantViewUI="{ participant, streamType }">
            <WhiteboardView :participant="participant" :stream-type="streamType" />
          </template>
        </RoomViewPC>
      </div>

      <div class="mini-window-controls">
        <MicButton hide-menu />
        <CameraButton hide-menu />
        <span class="mini-window-divider" />
        <ToolbarButtonPC
          :label="t('Room.MiniRestore')"
          :icon="IconRestore"
          @click="restore"
        />
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, inject, shallowRef, watch } from 'vue';
import { DeviceStatus, useDeviceStore } from 'tuikit-atomicx-vue3/room';
import { IconRestore, OVERLAY_CONTEXT_KEY, useUIConfig, t } from '../../base';
import { RoomLayoutTemplate } from '../RoomView/layoutRules';
import ToolbarButtonPC from '../../layouts/ToolbarButtonPC/ToolbarButtonPC.vue';
import CameraButton from '../Device/CameraButton/index.vue';
import MicButton from '../Device/MicButton/index.vue';
import RoomViewPC from '../RoomView/RoomViewPC/RoomViewPC.vue';
import { useSingleStageStream } from '../RoomView/useParticipantStreams';
import WhiteboardView from '../Whiteboard/WhiteboardView/WhiteboardView.vue';
import { useMiniWindow } from './useMiniWindow';

defineProps<{ reuseStage?: boolean }>();
const picture = shallowRef<HTMLElement | null>(null);

const { uiConfig } = useUIConfig();
const { stageStream } = useSingleStageStream();
/* The picture-in-picture document needs the opener's theme carrier copied onto its
   mount point, and the provider already holds that element. */
const overlay = inject(OVERLAY_CONTEXT_KEY, null);
const { screenStatus } = useDeviceStore();
const { minimized, container, minimize, restore, dismissAuto } = useMiniWindow(
  computed(() => overlay?.root.value ?? null),
);
const isPip = computed(() => Boolean(container.value));
const theme = computed(() => uiConfig.theme);

/* A local screen share moves the meeting into the mini window, so the user can work in the
   shared app and still see the room. Ending the share closes it only if the share opened it. */
const isScreenSharing = computed(() => screenStatus.value === DeviceStatus.On);
watch(isScreenSharing, (sharing) => {
  if (sharing) {
    void minimize({ auto: true });
  } else {
    dismissAuto();
  }
});

/* The scene swaps its stage for a placeholder while the meeting plays in the system window. */
defineExpose({ picture, minimize, restore, dismissAuto, isPip });
</script>

<style scoped lang="scss">
.mini-window {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--rk-text-primary);
  background: var(--rk-bg-page);
}

.mini-window-pip {
  width: 100%;
  height: 100%;
}

.mini-window-floating {
  position: absolute;
  right: 20px;
  bottom: 20px;
  z-index: 40;
  width: 280px;
  max-width: calc(100% - 40px);
  height: 214px;
  min-height: 0;
  border: 1px solid var(--rk-border);
  border-radius: 14px;
  box-shadow: var(--rk-shadow-dialog);
}

.mini-window-picture {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--rk-bg-page);
}

.mini-window-picture > :deep(*) {
  width: 100%;
  height: 100%;
}

/* When the main speaker view teleports in, only its stage tile fits the mini window. */
.mini-window-picture :deep(.speaker-layout-list),
.mini-window-picture :deep(.speaker-strip-rail) {
  display: none;
}

/* The share plays whole (fit), letterboxed on black like the share stage. */
.mini-window-picture :deep(.is-screen) {
  background: #000;
}

/* The sharing badge one step smaller than on the stage, to suit the window. */
.mini-window-picture :deep(.participant-view-overlay-share-badge) {
  height: 24px;
  padding: 0 10px 0 8px;
}

.mini-window-picture :deep(.participant-view-overlay-share-badge .rk-icon) {
  --rk-icon-size: 14px;
}

.mini-window-controls {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
  justify-content: center;
  padding: 8px;
  background: var(--rk-bg-page);
}

.mini-window-divider {
  width: 1px;
  height: 20px;
  background: var(--rk-border);
}
</style>
