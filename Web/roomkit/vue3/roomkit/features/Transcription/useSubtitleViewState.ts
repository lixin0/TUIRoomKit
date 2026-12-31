import { reactive, toRef, toRefs, watch } from 'vue';
import { useRoomStore } from 'tuikit-atomicx-vue3/room';
import type { DragContainerPosition } from '../../base';
import { DEFAULT_CAPTION_FONT_SIZE } from './constants';

/**
 * Local, per-participant view state for AI captions.
 *
 * Each participant independently controls what they see. State lives at module
 * level so a toolbar overflow remount does not drop an open overlay.
 */
const createInitialState = () => ({
  capViewOpen: false,
  /** Local translation switch: what others say gets translated into the source language. */
  showTrans: false,
  /** Whether the overlay keeps the source-language line above the translation, once translation is on. */
  showSourceLanguage: true,
  fontSize: DEFAULT_CAPTION_FONT_SIZE,
  dockPosition: null as DragContainerPosition | null,
  /** User-chosen overlay width in px; `null` keeps the CSS 50% default. */
  dockWidth: null as number | null,
  /** True while the dock is faded out for inactivity; `useSubtitleAutoHide` owns this flag. */
  isAutoHidden: false,
  /** One-shot "captions are on" hint, shown only when the user opens the overlay. */
  enableHintVisible: false,
  /** True while at least one speaker line is still on the overlay. */
  hasCaptionMessages: false,
});

const state = reactive(createInitialState());

const resetSubtitleViewState = () => {
  Object.assign(state, createInitialState());
};

const { currentRoom } = useRoomStore();

/**
 * Show the one-shot "captions are on" intro. Used both when the overlay first
 * opens and when the user clicks to show it again after it has faded idle.
 */
const presentCaptionHint = () => {
  state.isAutoHidden = false;
  state.enableHintVisible = true;
  state.capViewOpen = true;
};

const hideCaptionOverlay = () => {
  if (!state.capViewOpen) {
    return;
  }
  state.capViewOpen = false;
};

watch(toRef(state, 'capViewOpen'), (open) => {
  if (!open) {
    state.enableHintVisible = false;
    state.hasCaptionMessages = false;
    state.isAutoHidden = false;
  }
}, { flush: 'sync' });

watch(
  () => currentRoom.value?.roomID,
  (roomID, previousRoomID) => {
    if (roomID !== previousRoomID) {
      resetSubtitleViewState();
    }
  },
);

export function useSubtitleViewState() {
  return {
    ...toRefs(state),
    presentCaptionHint,
    hideCaptionOverlay,
  };
}
