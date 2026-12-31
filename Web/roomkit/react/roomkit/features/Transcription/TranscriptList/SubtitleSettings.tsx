import { IconArrowRight, IconCheck, TUISwitch } from '../../../base';
import { useI18n } from '../../../i18n';
import { useSubtitleViewState } from '../useSubtitleViewState';
import { useSubtitleSettings } from './useSubtitleSettings';
import './SubtitleSettings.scss';

export function SubtitleSettings() {
  const { t } = useI18n();
  const { showTrans, setShowTrans, showSourceLanguage, setShowSourceLanguage, fontSize, setFontSize } = useSubtitleViewState();
  const {
    pickerType,
    setPickerType,
    sourceLanguageLabel,
    fontSizeOptions,
    pickerValue,
    pickerOptions,
    applyPickedLanguage,
    openPicker,
  } = useSubtitleSettings();

  const pickerTitle = t('AITools.SourceLanguage');

  return (
    <div
      className={[
        'cap-settings',
        pickerType ? 'cap-settings-picking' : '',
      ].filter(Boolean).join(' ')}
    >
      {pickerType
        ? (
          <>
            <div className="cap-settings-picker-head">
              <div
                className="cap-settings-back"
                role="button"
                tabIndex={0}
                onClick={() => setPickerType(undefined)}
              >
                <IconArrowRight className="cap-settings-back-icon" size={16} />
              </div>
              <span className="cap-settings-picker-title">{pickerTitle}</span>
            </div>
            <div className="cap-settings-picker-list">
              {pickerOptions.map(option => (
                <div
                  key={option.value}
                  className={[
                    'cap-settings-picker-item',
                    option.value === pickerValue ? 'is-selected' : '',
                  ].filter(Boolean).join(' ')}
                  role="button"
                  tabIndex={0}
                  onClick={() => applyPickedLanguage(option.value)}
                >
                  <span className="cap-settings-picker-label">{option.label}</span>
                  {option.value === pickerValue ? <IconCheck size={14} /> : null}
                </div>
              ))}
            </div>
          </>
        )
        : (
          <>
            <div className="cap-settings-title">
              {t('AITools.GroupTranscription')}
            </div>
            <div
              className="cap-settings-row is-navigable"
              role="button"
              tabIndex={0}
              onClick={() => openPicker()}
            >
              <span className="cap-settings-label">{t('AITools.SourceLanguage')}</span>
              <span className="cap-settings-value">
                <span className="cap-settings-value-text">{sourceLanguageLabel}</span>
                <IconArrowRight size={12} />
              </span>
            </div>
            <div className="cap-settings-separator" />

            <div className="cap-settings-title">
              {t('AITools.GroupTranslation')}
            </div>
            <div className="cap-settings-row is-toggle">
              <span className="cap-settings-label">{t('AITools.TranslationSwitchLabel')}</span>
              <TUISwitch
                modelValue={showTrans}
                onUpdateModelValue={setShowTrans}
                size="sm"
              />
            </div>
            {showTrans ? (
              <div className="cap-settings-row is-toggle">
                <span className="cap-settings-label">{t('AITools.ShowOriginalSwitchLabel')}</span>
                <TUISwitch
                  modelValue={showSourceLanguage}
                  onUpdateModelValue={setShowSourceLanguage}
                  size="sm"
                />
              </div>
            ) : null}

            <div className="cap-settings-separator" />
            <div className="cap-settings-title">
              {t('AITools.GroupSubtitle')}
            </div>
            <div className="cap-settings-row">
              <span className="cap-settings-label">{t('AITools.FontSize')}</span>
              <div className="cap-settings-sizes">
                {fontSizeOptions.map(option => (
                  <div
                    key={option.value}
                    className={[
                      'cap-settings-size',
                      fontSize === option.value ? 'is-active' : '',
                    ].filter(Boolean).join(' ')}
                    role="button"
                    tabIndex={0}
                    onClick={() => setFontSize(option.value)}
                  >
                    {option.label}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
    </div>
  );
}

export default SubtitleSettings;
