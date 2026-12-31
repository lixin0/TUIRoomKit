<template>
  <TUIPopup
    :open="open"
    height="60%"
    :closable="false"
    @close="emit('close')"
  >
    <template #header>
      <button
        v-if="pickerType"
        class="caption-settings-back"
        type="button"
        @click="pickerType = undefined"
      >
        <IconArrowRight :size="16" />
      </button>
      <div class="caption-settings-title">
        {{ pickerType === 'source' ? t('AITools.SourceLanguage') : t('AITools.SettingsTitle') }}
      </div>
    </template>
    <div class="caption-settings-mobile">
      <template v-if="pickerType">
        <button
          v-for="option in pickerOptions"
          :key="option.value"
          class="caption-settings-lang"
          type="button"
          :class="{ 'is-selected': option.value === pickerValue }"
          @click="applyPickedLanguage(option.value)"
        >
          <span>{{ option.label }}</span>
          <IconCheck v-if="option.value === pickerValue" :size="16" />
        </button>
      </template>
      <template v-else>
        <button
          class="caption-settings-row is-nav"
          type="button"
          @click="openPicker()"
        >
          <span>{{ t('AITools.SourceLanguage') }}</span>
          <span class="caption-settings-value">
            {{ sourceLanguageLabel }}
            <IconChevronRightMobile :size="12" />
          </span>
        </button>
        <div class="caption-settings-row">
          <span>{{ t('AITools.TranslationSwitchLabel') }}</span>
          <TUISwitch v-model="showTrans" size="lg" />
        </div>
        <div class="caption-settings-row" :class="{ 'is-disabled': !showTrans }">
          <span>{{ t('AITools.ShowOriginalSwitchLabel') }}</span>
          <TUISwitch
            v-model="showSourceLanguage"
            :disabled="!showTrans"
            size="lg"
          />
        </div>
      </template>
    </div>
  </TUIPopup>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { IconArrowRight, IconCheck, IconChevronRightMobile, TUIPopup, TUISwitch, t } from '../../../base';
import { useSubtitleViewState } from '../useSubtitleViewState';
import { useSubtitleSettings } from './useSubtitleSettings';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const { showTrans, showSourceLanguage } = useSubtitleViewState();
const {
  pickerType,
  sourceLanguageLabel,
  pickerValue,
  pickerOptions,
  applyPickedLanguage,
  openPicker,
} = useSubtitleSettings();

watch(() => props.open, (open) => {
  if (open) {
    pickerType.value = undefined;
  }
});
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as *;

.caption-settings-mobile {
  display: flex;
  flex-direction: column;
  padding-bottom: 16px;
}

.caption-settings-back {
  @include icon-button(32px);

  color: var(--rk-text-primary);
  transform: rotate(180deg);
}

.caption-settings-title {
  @include ellipsis;

  flex: 1;
  font-size: var(--rk-fs-lg);
  font-weight: 600;
  line-height: 20px;
}

.caption-settings-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 10px 0;
  font-size: var(--rk-fs-md);
  color: inherit;
  text-align: left;
  background: transparent;
  border: 0;
}

.caption-settings-row.is-nav {
  cursor: pointer;
}

.caption-settings-row.is-disabled > span {
  opacity: var(--rk-disabled-opacity);
}

.caption-settings-value {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  font-size: var(--rk-fs-sm);
  color: var(--rk-text-tertiary);
}

.caption-settings-lang {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 2px;
  font-size: var(--rk-fs-md);
  color: inherit;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.caption-settings-lang.is-selected {
  color: var(--rk-brand);
}
</style>
