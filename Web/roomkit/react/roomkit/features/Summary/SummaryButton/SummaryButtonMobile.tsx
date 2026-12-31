import { IconMinutes } from '../../../base';
import { useI18n } from '../../../i18n';
import ToolbarButtonMobile from '../../../layouts/ToolbarButtonMobile/ToolbarButtonMobile';
import { useSummaryState } from '../useSummaryState';

export interface SummaryButtonMobileProps {
  panelOpen?: boolean;
  onTogglePanel?: (open: boolean) => void;
}

export function SummaryButtonMobile(props: SummaryButtonMobileProps) {
  const { panelOpen, onTogglePanel } = props;
  const { t } = useI18n();
  const { isSummaryOn, startSummary } = useSummaryState();

  function handleClick() {
    const opening = !panelOpen;
    if (opening && !isSummaryOn) {
      void startSummary();
    }
    onTogglePanel?.(opening);
  }

  return (
    <ToolbarButtonMobile
      label={t('Summary.RecordLabel')}
      active={panelOpen}
      running={isSummaryOn}
      onClick={handleClick}
    >
      <IconMinutes size={20} />
    </ToolbarButtonMobile>
  );
}

export default SummaryButtonMobile;
