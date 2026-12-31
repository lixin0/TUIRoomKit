import { useRoomParticipantStore } from 'tuikit-atomicx-vue3/room';
import type { TranscriberMessage } from 'tuikit-atomicx-vue3/room';
import type { CaptionDisplayMode } from './constants';

const { participantList } = useRoomParticipantStore();

const getParticipant = (userID: string) => participantList.value.find(participant => participant.userID === userID);

export const getDisplayName = (userID: string) => {
  const participant = getParticipant(userID);
  return participant?.nameCard || participant?.userName || participant?.userID || userID;
};

export const getDisplayAvatar = (userID: string) => getParticipant(userID)?.avatarURL || '';

/**
 * Concatenate consecutive caption turns without forcing a visual jump.
 * CJK and already-punctuated tails stay glued; Latin words get a space.
 */
export const joinCaptionText = (left: string, right: string): string => {
  if (!left) {
    return right;
  }
  if (!right) {
    return left;
  }
  const glueWithSpace = !/[\s\u3400-\u9fff。！？、，,；;：:]$/.test(left)
    && !/^[\s\u3400-\u9fff]/.test(right);
  return glueWithSpace ? `${left} ${right}` : `${left}${right}`;
};

/**
 * Each listener receives at most one translation — their own language — so
 * the first value is the translation to render.
 */
const getTranslationText = (message: TranscriberMessage): string => (
  Object.values(message.translationTexts ?? {})[0] ?? ''
);

/**
 * Transcript and captions both read source first, then translation. `translation`
 * is empty unless `mode` is `bilingual`. In `translation-only` the translation
 * takes the main line and the original is dropped; utterances without a
 * translation yet fall back to the recognized source.
 * The caption overlay always requests `bilingual` so hide can animate the
 * existing slot closed instead of deleting the string and snapping height.
 */
export const getRecordLines = (
  message: TranscriberMessage,
  mode: CaptionDisplayMode,
): { source: string; translation: string } => {
  const source = message.sourceText;
  if (mode === 'source-only') {
    return { source, translation: '' };
  }
  const translation = getTranslationText(message);
  if (mode === 'translation-only') {
    return { source: translation || source, translation: '' };
  }
  return { source, translation };
};
