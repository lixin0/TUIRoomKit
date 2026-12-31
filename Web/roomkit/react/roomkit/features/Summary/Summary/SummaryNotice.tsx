import { getPlatform } from '@tencentcloud/universal-api';
import { IconClose, IconMinutes, TUIPopup } from '../../../base';
import { useI18n } from '../../../i18n';
import { setSummaryView, useSummaryState } from '../useSummaryState';
import SummaryNoticeContent from './SummaryNoticeContent';
import './SummaryNotice.scss';

export interface SummaryNoticeProps {
  onView?: () => void;
}

export function SummaryNotice(props: SummaryNoticeProps) {
  const { onView } = props;
  const { t } = useI18n();
  const isPC = getPlatform() === 'pc';
  const { summary, summaryRecord, summaryView } = useSummaryState();

  function handleView() {
    setSummaryView('closed');
    onView?.();
  }

  if (isPC && summaryView === 'notice') {
    return (
      <div className="summary-notice-card">
        <div className="summary-notice-head">
          <span className="summary-notice-badge">
            <IconMinutes size={22} />
          </span>
          <div className="summary-notice-heading">
            <div className="summary-notice-ready">
              {t(summary.finished ? 'Summary.Ready' : 'Summary.GeneratingTitle')}
            </div>
            <div className="summary-notice-room" title={summaryRecord?.roomName}>
              {summaryRecord?.roomName}
            </div>
          </div>
          <div className="summary-notice-close" onClick={() => setSummaryView('closed')}>
            <IconClose size={12} />
          </div>
        </div>
        <SummaryNoticeContent onView={handleView} />
      </div>
    );
  }

  if (!isPC) {
    return (
      <TUIPopup
        open={summaryView === 'notice'}
        height="auto"
        headerSlot={(
          <span className="summary-notice-sheet-title">
            {t(summary.finished ? 'Summary.Ready' : 'Summary.GeneratingTitle')}
          </span>
        )}
        onUpdateOpen={(value) => {
          if (!value) {
            setSummaryView('closed');
          }
        }}
      >
        <SummaryNoticeContent onView={handleView} />
      </TUIPopup>
    );
  }

  return null;
}

export default SummaryNotice;
