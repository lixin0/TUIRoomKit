import { IconMinutes } from '../../../base';
import { useI18n } from '../../../i18n';
import ToolbarButtonPC from '../../../layouts/ToolbarButtonPC/ToolbarButtonPC';
import { useSummaryState } from '../useSummaryState';

export interface SummaryButtonPCProps {
  active?: boolean;
  panelOpen?: boolean;
  onTogglePanel?: (open: boolean) => void;
}

export function SummaryButtonPC(props: SummaryButtonPCProps) {
  const { active, panelOpen, onTogglePanel } = props;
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
    <ToolbarButtonPC
      label={t('Summary.RecordLabel')}
      icon={IconMinutes}
      active={active ?? panelOpen}
      running={isSummaryOn}
      overflowBehavior={{ select: handleClick }}
      onClick={handleClick}
    />
  );
}

export default SummaryButtonPC;
