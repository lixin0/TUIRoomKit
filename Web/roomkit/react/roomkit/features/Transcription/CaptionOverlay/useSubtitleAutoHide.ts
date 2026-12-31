import { useCallback, useEffect, useRef } from 'react';
import { AITranscriberStoreEvent } from 'tuikit-atomicx-react/room';
import { SUBTITLE_AUTO_HIDE_MS } from '../constants';
import { useRoomAITranscriberState } from '../useASRState';
import { setEnableHintVisible, setIsAutoHidden, useSubtitleViewState } from '../useSubtitleViewState';

/**
 * Auto-hides the caption dock after a quiet stretch: no new transcript line and
 * no user interaction for `SUBTITLE_AUTO_HIDE_MS`. Every activity — a new
 * transcript line or a pointer touch — shows the dock again and restarts the
 * countdown. Hiding also dismisses the one-shot intro hint; while `active` is
 * false (held or closed) the dock stays visible.
 */
export function useSubtitleAutoHide(active: boolean) {
  const { isAutoHidden, enableHintVisible } = useSubtitleViewState();
  const { subscribeEvent, unsubscribeEvent } = useRoomAITranscriberState();

  const activeRef = useRef(active);
  activeRef.current = active;
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  /** Brings the auto-hide mechanism back to its just-started state: dock visible, countdown full. */
  const resetAutoHiddenState = useCallback(() => {
    setIsAutoHidden(false);
    clearHideTimer();
    if (!activeRef.current) {
      return;
    }
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      setIsAutoHidden(true);
      setEnableHintVisible(false);
    }, SUBTITLE_AUTO_HIDE_MS);
  }, [clearHideTimer]);

  const handleTranscriberMessage = useCallback(() => {
    resetAutoHiddenState();
  }, [resetAutoHiddenState]);

  useEffect(() => {
    if (!active) {
      clearHideTimer();
      setIsAutoHidden(false);
      return undefined;
    }
    subscribeEvent(AITranscriberStoreEvent.onReceiveTranscriberMessage, handleTranscriberMessage);
    resetAutoHiddenState();
    return () => {
      unsubscribeEvent(AITranscriberStoreEvent.onReceiveTranscriberMessage, handleTranscriberMessage);
    };
  }, [active, handleTranscriberMessage, resetAutoHiddenState, subscribeEvent, unsubscribeEvent]);

  useEffect(() => {
    if (enableHintVisible && activeRef.current) {
      resetAutoHiddenState();
    }
  }, [enableHintVisible, resetAutoHiddenState]);

  useEffect(() => () => {
    unsubscribeEvent(AITranscriberStoreEvent.onReceiveTranscriberMessage, handleTranscriberMessage);
    clearHideTimer();
  }, [clearHideTimer, handleTranscriberMessage, unsubscribeEvent]);

  return { isAutoHidden, resetAutoHiddenState };
}
