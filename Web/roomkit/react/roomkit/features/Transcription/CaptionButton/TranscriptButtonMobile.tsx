import { IconSpeechToText } from '../../../base';
import { useI18n } from '../../../i18n';
import ToolbarButtonMobile from '../../../layouts/ToolbarButtonMobile/ToolbarButtonMobile';
import { useASRState } from '../useASRState';

export interface TranscriptButtonMobileProps {
  transcriptOpen?: boolean;
  onToggle?: () => void;
}

export function TranscriptButtonMobile(props: TranscriptButtonMobileProps) {
  const { transcriptOpen, onToggle } = props;
  const { t } = useI18n();
  const { asrOn, ensureASRStarted } = useASRState();

  function handleClick() {
    const opening = !transcriptOpen;
    onToggle?.();
    if (opening) {
      ensureASRStarted();
    }
  }

  return (
    <ToolbarButtonMobile
      label={t('AITools.RealtimeMessageList')}
      active={transcriptOpen}
      running={asrOn}
      onClick={handleClick}
    >
      <IconSpeechToText size={20} />
    </ToolbarButtonMobile>
  );
}

export default TranscriptButtonMobile;
