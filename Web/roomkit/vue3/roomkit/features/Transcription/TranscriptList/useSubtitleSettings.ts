import { computed, ref } from 'vue';
import { t } from '../../../base';
import { createSourceLanguageOptions } from '../constants';
import { useASRState } from '../useASRState';
import type { CaptionFontSize } from '../constants';

export type SubtitleSettingsPickerType = 'source';

/** Shared language and font controls for the dock and the transcript panel. */
export function useSubtitleSettings() {
  const { sourceLanguage } = useASRState();

  const pickerType = ref<SubtitleSettingsPickerType>();

  const sourceLanguageOptions = computed(() => createSourceLanguageOptions(t));

  const sourceLanguageLabel = computed(
    () => sourceLanguageOptions.value.find(option => option.value === sourceLanguage.value)?.label ?? '',
  );

  const fontSizeOptions = computed<{ value: CaptionFontSize; label: string }[]>(() => [
    { value: 's', label: t('AITools.FontSizeSmall') },
    { value: 'm', label: t('AITools.FontSizeMedium') },
    { value: 'l', label: t('AITools.FontSizeLarge') },
  ]);

  const pickerValue = computed(() => sourceLanguage.value);
  const pickerOptions = computed(() => sourceLanguageOptions.value);

  function applyPickedLanguage(value: string) {
    pickerType.value = undefined;
    sourceLanguage.value = value;
  }

  function openPicker() {
    pickerType.value = 'source';
  }

  return {
    pickerType,
    sourceLanguageLabel,
    fontSizeOptions,
    pickerValue,
    pickerOptions,
    applyPickedLanguage,
    openPicker,
  };
}
