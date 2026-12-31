import { IconTranscriptionStatus } from '../../../base';
import { useI18n } from '../../../i18n';
import TopbarStatusButton from '../../../layouts/TopbarStatusButton/TopbarStatusButton';
import { useASRState } from '../useASRState';

export interface TranscriptionStatusPCProps {
  compact?: boolean;
}

export function TranscriptionStatusPC(props: TranscriptionStatusPCProps) {
  const { compact } = props;
  const { t } = useI18n();
  const { asrOn, confirmStopASR } = useASRState();

  if (!asrOn) {
    return null;
  }

  return (
    <TopbarStatusButton
      label={t('AITools.Transcribing')}
      tooltip={t('AITools.StopTranscription')}
      compact={compact}
      iconSlot={<IconTranscriptionStatus size={12} />}
      onClick={() => {
        void confirmStopASR();
      }}
    />
  );
}

export default TranscriptionStatusPC;
