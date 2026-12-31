import { useState } from 'react';
import { TUITabPane, TUITabs } from '../../../base';
import { useI18n } from '../../../i18n';
import CameraPreview from '../../Device/VideoSettings/CameraPreview';
import BeautySettings from '../../VideoEffect/BeautySettings/BeautySettings';
import VirtualBackgroundSettings from '../../VideoEffect/VirtualBackgroundSettings/VirtualBackgroundSettings';

type EffectPanel = 'background' | 'beauty';

export function VideoEffectSettings() {
  const { t } = useI18n();
  const [panel, setPanel] = useState<EffectPanel>('background');
  const [isPreviewing, setIsPreviewing] = useState(false);

  return (
    <div className="video-effect-settings">
      <CameraPreview previewing={isPreviewing} onUpdatePreviewing={setIsPreviewing} />

      <TUITabs
        modelValue={panel}
        onUpdateModelValue={value => setPanel(value as EffectPanel)}
      >
        <TUITabPane value="background" label={t('VirtualBackground.Title')} keepAlive>
          <VirtualBackgroundSettings previewReady={isPreviewing} />
        </TUITabPane>
        <TUITabPane value="beauty" label={t('Beauty.Title')} keepAlive>
          <BeautySettings previewReady={isPreviewing} />
        </TUITabPane>
      </TUITabs>
    </div>
  );
}

export default VideoEffectSettings;
