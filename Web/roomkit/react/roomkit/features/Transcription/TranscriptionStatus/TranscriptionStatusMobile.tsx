import { IconTranscriptionStatus } from '../../../base';
import { useI18n } from '../../../i18n';
import TopbarStatusButton from '../../../layouts/TopbarStatusButton/TopbarStatusButton';
import { useASRState } from '../useASRState';

export interface TranscriptionStatusMobileProps {
  compact?: boolean;
}

export function TranscriptionStatusMobile(props: TranscriptionStatusMobileProps) {
  const { compact } = props;
  const { t } = useI18n();
  const { asrOn, confirmStopASR } = useASRState();

  if (!asrOn) {
    return null;
  }

  return (
    <TopbarStatusButton
      label={t('AITools.Transcribing')}
      mobile
      compact={compact}
      iconSlot={<IconTranscriptionStatus size={10} />}
      onClick={() => {
        void confirmStopASR();
      }}
    />
  );
}

export default TranscriptionStatusMobile;
