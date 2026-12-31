import { useEffect } from 'react';
import { IconArrowRight, IconCheck, IconChevronRightMobile, TUIPopup, TUISwitch } from '../../../base';
import { useI18n } from '../../../i18n';
import { useSubtitleViewState } from '../useSubtitleViewState';
import { useSubtitleSettings } from './useSubtitleSettings';
import './CaptionSettingsMobile.scss';

export interface CaptionSettingsMobileProps {
  open: boolean;
  onClose?: () => void;
}

export function CaptionSettingsMobile(props: CaptionSettingsMobileProps) {
  const { open, onClose } = props;
  const { t } = useI18n();
  const { showTrans, setShowTrans, showSourceLanguage, setShowSourceLanguage } = useSubtitleViewState();
  const {
    pickerType,
    setPickerType,
    sourceLanguageLabel,
    pickerValue,
    pickerOptions,
    applyPickedLanguage,
    openPicker,
  } = useSubtitleSettings();

  useEffect(() => {
    if (open) {
      setPickerType(undefined);
    }
  }, [open, setPickerType]);

  return (
    <TUIPopup
      open={open}
      height="60%"
      closable={false}
      onClose={() => onClose?.()}
      headerSlot={(
        <>
          {pickerType
            ? (
              <div
                className="caption-settings-back"
                role="button"
                tabIndex={0}
                onClick={() => setPickerType(undefined)}
              >
                <IconArrowRight size={16} />
              </div>
            )
            : null}
          <div className="caption-settings-title">
            {pickerType === 'source' ? t('AITools.SourceLanguage') : t('AITools.SettingsTitle')}
          </div>
        </>
      )}
    >
      <div className="caption-settings-mobile">
        {pickerType
          ? (
            pickerOptions.map(option => (
              <div
                key={option.value}
                className={[
                  'caption-settings-lang',
                  option.value === pickerValue ? 'is-selected' : '',
                ].filter(Boolean).join(' ')}
                role="button"
                tabIndex={0}
                onClick={() => applyPickedLanguage(option.value)}
              >
                <span>{option.label}</span>
                {option.value === pickerValue ? <IconCheck size={16} /> : null}
              </div>
            ))
          )
          : (
            <>
              <div
                className="caption-settings-row is-nav"
                role="button"
                tabIndex={0}
                onClick={() => openPicker()}
              >
                <span>{t('AITools.SourceLanguage')}</span>
                <span className="caption-settings-value">
                  {sourceLanguageLabel}
                  <IconChevronRightMobile size={12} />
                </span>
              </div>
              <div className="caption-settings-row">
                <span>{t('AITools.TranslationSwitchLabel')}</span>
                <TUISwitch
                  modelValue={showTrans}
                  size="lg"
                  onUpdateModelValue={setShowTrans}
                />
              </div>
              <div className={['caption-settings-row', !showTrans ? 'is-disabled' : ''].filter(Boolean).join(' ')}>
                <span>{t('AITools.ShowOriginalSwitchLabel')}</span>
                <TUISwitch
                  modelValue={showSourceLanguage}
                  disabled={!showTrans}
                  size="lg"
                  onUpdateModelValue={setShowSourceLanguage}
                />
              </div>
            </>
          )}
      </div>
    </TUIPopup>
  );
}

export default CaptionSettingsMobile;
