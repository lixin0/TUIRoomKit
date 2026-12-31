import { IconMinutesSpark } from '../../../base';
import { useI18n } from '../../../i18n';
import TopbarStatusButton from '../../../layouts/TopbarStatusButton/TopbarStatusButton';
import { useSummaryState } from '../useSummaryState';

export interface SummaryStatusMobileProps {
  compact?: boolean;
}

export function SummaryStatusMobile(props: SummaryStatusMobileProps) {
  const { compact } = props;
  const { t } = useI18n();
  const { isSummaryOn, confirmStopSummary } = useSummaryState();

  if (!isSummaryOn) {
    return null;
  }

  return (
    <TopbarStatusButton
      label={t('Summary.GeneratingLabel')}
      mobile
      compact={compact}
      iconSlot={<IconMinutesSpark size={10} />}
      onClick={() => {
        void confirmStopSummary();
      }}
    />
  );
}

export default SummaryStatusMobile;
