import { onUnmounted, watch } from 'vue';
import type { Ref } from 'vue';
import { AITranscriberStoreEvent } from 'tuikit-atomicx-vue3/room';
import { useRoomAITranscriberState } from '../useASRState';
import { useSubtitleViewState } from '../useSubtitleViewState';
import { SUBTITLE_AUTO_HIDE_MS } from '../constants';

/**
 * Auto-hides the caption dock after a quiet stretch: no new transcript line and
 * no user interaction for `SUBTITLE_AUTO_HIDE_MS`. Every activity — a new
 * transcript line or a pointer touch — shows the dock again and restarts the
 * countdown. Hiding also dismisses the one-shot intro hint; while `active` is
 * false (held or closed) the dock stays visible.
 */
export function useSubtitleAutoHide(active: Ref<boolean>) {
  const { isAutoHidden, enableHintVisible } = useSubtitleViewState();
  const { subscribeEvent, unsubscribeEvent } = useRoomAITranscriberState();

  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  const clearHideTimer = () => {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  };

  /** Brings the auto-hide mechanism back to its just-started state: dock visible, countdown full. */
  const resetAutoHiddenState = () => {
    isAutoHidden.value = false;
    clearHideTimer();
    if (active.value) {
      hideTimer = setTimeout(() => {
        hideTimer = null;
        isAutoHidden.value = true;
        enableHintVisible.value = false;
      }, SUBTITLE_AUTO_HIDE_MS);
    }
  };

  watch(active, (on) => {
    if (on) {
      subscribeEvent(AITranscriberStoreEvent.onReceiveTranscriberMessage, resetAutoHiddenState);
      resetAutoHiddenState();
      return;
    }
    unsubscribeEvent(AITranscriberStoreEvent.onReceiveTranscriberMessage, resetAutoHiddenState);
    clearHideTimer();
    isAutoHidden.value = false;
  }, { immediate: true });

  // Presenting the intro hint restarts its auto-hide clock.
  watch(enableHintVisible, (show) => {
    if (show && active.value) {
      resetAutoHiddenState();
    }
  }, { flush: 'sync', immediate: true });

  onUnmounted(() => {
    unsubscribeEvent(AITranscriberStoreEvent.onReceiveTranscriberMessage, resetAutoHiddenState);
    clearHideTimer();
  });

  return { isAutoHidden, resetAutoHiddenState };
}
