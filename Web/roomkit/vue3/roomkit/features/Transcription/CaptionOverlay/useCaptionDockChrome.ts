import { computed } from 'vue';
import type { Ref } from 'vue';
import { useASRState } from '../useASRState';
import { useSubtitleViewState } from '../useSubtitleViewState';
import { useSubtitleAutoHide } from './useSubtitleAutoHide';

/** Shared overlay chrome: action visibility and the idle fade. */
export function useCaptionDockChrome(isOverlayHeld: Ref<boolean>) {
  const {
    capViewOpen,
    enableHintVisible,
    hasCaptionMessages,
  } = useSubtitleViewState();
  const { asrOn } = useASRState();

  /** Anything on screen the fade must not wipe out. */
  const hasVisibleContent = computed(
    () => enableHintVisible.value || hasCaptionMessages.value || isOverlayHeld.value,
  );
  const showDockActions = computed(
    () => asrOn.value && !enableHintVisible.value,
  );

  const { isAutoHidden, resetAutoHiddenState } = useSubtitleAutoHide(
    computed(() => asrOn.value && capViewOpen.value && !isOverlayHeld.value),
  );

  return {
    hasVisibleContent,
    showDockActions,
    isAutoHidden,
    resetAutoHiddenState,
  };
}
