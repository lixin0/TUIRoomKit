import { IconMinutesSpark } from '../../../base';
import { useI18n } from '../../../i18n';
import TopbarStatusButton from '../../../layouts/TopbarStatusButton/TopbarStatusButton';
import { useSummaryState } from '../useSummaryState';

export interface SummaryStatusPCProps {
  compact?: boolean;
}

export function SummaryStatusPC(props: SummaryStatusPCProps) {
  const { compact } = props;
  const { t } = useI18n();
  const { isSummaryOn, confirmStopSummary } = useSummaryState();

  if (!isSummaryOn) {
    return null;
  }

  return (
    <TopbarStatusButton
      label={t('Summary.GeneratingLabel')}
      tooltip={t('Summary.StopLabel')}
      compact={compact}
      iconSlot={<IconMinutesSpark size={12} />}
      onClick={() => {
        void confirmStopSummary();
      }}
    />
  );
}

export default SummaryStatusPC;
