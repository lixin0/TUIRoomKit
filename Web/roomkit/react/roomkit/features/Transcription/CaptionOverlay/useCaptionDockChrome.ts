import { useASRState } from '../useASRState';
import { useSubtitleViewState } from '../useSubtitleViewState';
import { useSubtitleAutoHide } from './useSubtitleAutoHide';

/** Shared overlay chrome: action visibility and the idle fade. */
export function useCaptionDockChrome(isOverlayHeld: boolean) {
  const {
    capViewOpen,
    enableHintVisible,
    hasCaptionMessages,
  } = useSubtitleViewState();
  const { asrOn } = useASRState();

  const hasVisibleContent = enableHintVisible || hasCaptionMessages || isOverlayHeld;
  const showDockActions = asrOn && !enableHintVisible;

  const { isAutoHidden, resetAutoHiddenState } = useSubtitleAutoHide(
    asrOn && capViewOpen && !isOverlayHeld,
  );

  return {
    hasVisibleContent,
    showDockActions,
    isAutoHidden,
    resetAutoHiddenState,
  };
}
