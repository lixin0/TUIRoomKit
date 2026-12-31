import { IconLiveCaption } from '../../../base';
import { useI18n } from '../../../i18n';
import ToolbarButtonMobile from '../../../layouts/ToolbarButtonMobile/ToolbarButtonMobile';
import { useASRState } from '../useASRState';

export function LiveCaptionButtonMobile() {
  const { t } = useI18n();
  const { isCaptionShown, toggleLiveCaptions } = useASRState();

  return (
    <ToolbarButtonMobile
      label={t('AITools.Entry')}
      active={false}
      running={isCaptionShown}
      onClick={toggleLiveCaptions}
    >
      <IconLiveCaption size={20} />
    </ToolbarButtonMobile>
  );
}

export default LiveCaptionButtonMobile;
