import { useEffect, useSyncExternalStore } from 'react';
import { useRoomStore } from 'tuikit-atomicx-react/room';
import type { DragContainerPosition } from '../../base';
import { DEFAULT_CAPTION_FONT_SIZE } from './constants';
import type { CaptionFontSize } from './constants';

export type { DragContainerPosition } from '../../base';

/**
 * Local, per-participant view state for AI captions.
 *
 * Each participant independently controls what they see. State lives at module
 * level so a toolbar overflow remount does not drop an open overlay.
 */
interface SubtitleViewState {
  capViewOpen: boolean;
  showTrans: boolean;
  showSourceLanguage: boolean;
  fontSize: CaptionFontSize;
  dockPosition: DragContainerPosition | null;
  dockWidth: number | null;
  isAutoHidden: boolean;
  enableHintVisible: boolean;
  hasCaptionMessages: boolean;
}

const initialState = (): SubtitleViewState => ({
  capViewOpen: false,
  showTrans: false,
  showSourceLanguage: true,
  fontSize: DEFAULT_CAPTION_FONT_SIZE,
  dockPosition: null,
  dockWidth: null,
  isAutoHidden: false,
  enableHintVisible: false,
  hasCaptionMessages: false,
});

let state = initialState();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach(listener => listener());
}

function patch(partial: Partial<SubtitleViewState>) {
  state = { ...state, ...partial };
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

export function getShowTrans(): boolean {
  return state.showTrans;
}

export function getCapViewOpen(): boolean {
  return state.capViewOpen;
}

export function setCapViewOpen(open: boolean) {
  if (state.capViewOpen === open) {
    return;
  }
  state = {
    ...state,
    capViewOpen: open,
    ...(open
      ? {}
      : {
        enableHintVisible: false,
        hasCaptionMessages: false,
        isAutoHidden: false,
      }),
  };
  emit();
}

export function setShowTrans(showTrans: boolean) {
  patch({ showTrans });
}

export function setShowSourceLanguage(showSourceLanguage: boolean) {
  patch({ showSourceLanguage });
}

export function setFontSize(fontSize: CaptionFontSize) {
  patch({ fontSize });
}

export function setDockPosition(dockPosition: DragContainerPosition | null) {
  patch({ dockPosition });
}

export function setDockWidth(dockWidth: number | null) {
  patch({ dockWidth });
}

export function setIsAutoHidden(isAutoHidden: boolean) {
  patch({ isAutoHidden });
}

export function setEnableHintVisible(enableHintVisible: boolean) {
  patch({ enableHintVisible });
}

export function setHasCaptionMessages(hasCaptionMessages: boolean) {
  patch({ hasCaptionMessages });
}

export function resetSubtitleViewState() {
  state = initialState();
  emit();
}

/**
 * Show the one-shot "captions are on" intro. Used both when the overlay first
 * opens and when the user clicks to show it again after it has faded idle.
 */
export function presentCaptionHint() {
  state = {
    ...state,
    isAutoHidden: false,
    enableHintVisible: true,
    capViewOpen: true,
  };
  emit();
}

export function hideCaptionOverlay() {
  if (!state.capViewOpen) {
    return;
  }
  setCapViewOpen(false);
}

let subtitleRoomSeen = false;
let subtitleRoomID: string | undefined;

function syncSubtitleRoom(roomID: string | undefined) {
  if (!subtitleRoomSeen) {
    subtitleRoomSeen = true;
    subtitleRoomID = roomID;
    return;
  }
  if (roomID !== subtitleRoomID) {
    subtitleRoomID = roomID;
    resetSubtitleViewState();
  }
}

export function useSubtitleViewState() {
  const { currentRoom } = useRoomStore();
  const roomID = currentRoom?.roomID;
  useEffect(() => {
    syncSubtitleRoom(roomID);
  }, [roomID]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return {
    ...snapshot,
    setCapViewOpen,
    setShowTrans,
    setShowSourceLanguage,
    setFontSize,
    setDockPosition,
    setDockWidth,
    setIsAutoHidden,
    setEnableHintVisible,
    setHasCaptionMessages,
    presentCaptionHint,
    hideCaptionOverlay,
  };
}
