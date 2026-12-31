import { useState } from 'react';
import { useI18n } from '../../../i18n';
import { createSourceLanguageOptions } from '../constants';
import { useASRState } from '../useASRState';
import type { CaptionFontSize } from '../constants';

export type SubtitleSettingsPickerType = 'source';

/** Shared language and font controls for the dock and the transcript panel. */
export function useSubtitleSettings() {
  const { t } = useI18n();
  const { sourceLanguage, setSourceLanguage } = useASRState();
  const [pickerType, setPickerType] = useState<SubtitleSettingsPickerType>();

  const sourceLanguageOptions = createSourceLanguageOptions(t);
  const sourceLanguageLabel = sourceLanguageOptions.find(option => option.value === sourceLanguage)?.label ?? '';
  const fontSizeOptions: { value: CaptionFontSize; label: string }[] = [
    { value: 's', label: t('AITools.FontSizeSmall') },
    { value: 'm', label: t('AITools.FontSizeMedium') },
    { value: 'l', label: t('AITools.FontSizeLarge') },
  ];
  const pickerValue = sourceLanguage;
  const pickerOptions = sourceLanguageOptions;

  function applyPickedLanguage(value: string) {
    setPickerType(undefined);
    setSourceLanguage(value);
  }

  function openPicker() {
    setPickerType('source');
  }

  return {
    pickerType,
    setPickerType,
    sourceLanguageLabel,
    fontSizeOptions,
    pickerValue,
    pickerOptions,
    applyPickedLanguage,
    openPicker,
  };
}
