/** Picker option for ASR source / target language. */
export interface ASRSettingsOption<T = string> {
  label: string;
  value: T;
}

/** A speaker's caption line is dropped this long after its last update. */
export const SUBTITLE_CLEAR_DELAY_MS = 5000;

/** Upper bound of speakers rendered side by side in the caption dock. */
export const MAX_CONCURRENT_SPEAKERS = 2;

/** Enter/leave duration for a concurrent speaker row. */
export const SPEAKER_ROW_TRANSITION_MS = 240;

/**
 * Soft cap on concatenated caption text kept per speaker. The overlay still
 * clips to a single caption line; this only bounds the streaming DOM.
 */
export const MAX_CAPTION_BUFFER_CHARS = 240;

/** Stagger between newly appended graphemes. Rewritten tails are not replayed. */
export const STREAM_CHAR_REVEAL_MS = 30;

export const DEFAULT_SOURCE_LANGUAGE = 'zh_en';

/**
 * RoomKit caption display mode: the recognized source, the source plus a
 * translation line, or the translation alone.
 */
export type CaptionDisplayMode = 'bilingual' | 'source-only' | 'translation-only';

export type CaptionFontSize = 's' | 'm' | 'l';

export const DEFAULT_CAPTION_FONT_SIZE: CaptionFontSize = 'm';

/** Floor for the caption dock width so the action strip and avatar still fit. */
export const MIN_CAPTION_DOCK_WIDTH = 360;
/** Inset the dock keeps from the stage edges while resizing. */
export const CAPTION_DOCK_EDGE_PADDING = 16;

export const CAPTION_FONT_SIZE_PC: Record<CaptionFontSize, number> = {
  s: 13,
  m: 15,
  l: 18,
};

/** The caption dock auto-hides itself after this long without any new speech. */
export const SUBTITLE_AUTO_HIDE_MS = 5000;

export const createSourceLanguageOptions = (translate: (key: string) => string): ASRSettingsOption<string>[] => [
  { label: translate('AITools.SourceLanguageChineseEnglish'), value: 'zh_en' },
  { label: translate('AITools.LanguageEnglish'), value: 'en' },
  { label: translate('AITools.LanguageCantonese'), value: 'zh-yue' },
  { label: translate('AITools.LanguageVietnamese'), value: 'vi' },
  { label: translate('AITools.LanguageJapanese'), value: 'ja' },
  { label: translate('AITools.LanguageKorean'), value: 'ko' },
  { label: translate('AITools.LanguageIndonesian'), value: 'id' },
  { label: translate('AITools.LanguageThai'), value: 'th' },
  { label: translate('AITools.LanguagePortuguese'), value: 'pt' },
  { label: translate('AITools.LanguageTurkish'), value: 'tr' },
  { label: translate('AITools.LanguageArabic'), value: 'ar' },
  { label: translate('AITools.LanguageSpanish'), value: 'es' },
  { label: translate('AITools.LanguageHindi'), value: 'hi' },
  { label: translate('AITools.LanguageFrench'), value: 'fr' },
  { label: translate('AITools.LanguageMalay'), value: 'ms' },
  { label: translate('AITools.LanguageFilipino'), value: 'fil' },
  { label: translate('AITools.LanguageGerman'), value: 'de' },
  { label: translate('AITools.LanguageItalian'), value: 'it' },
  { label: translate('AITools.LanguageRussian'), value: 'ru' },
];
