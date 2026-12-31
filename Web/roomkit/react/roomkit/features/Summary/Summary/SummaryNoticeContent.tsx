import { getPlatform } from '@tencentcloud/universal-api';
import { IconCalendar, IconMembers } from '../../../base';
import { useI18n } from '../../../i18n';
import { setSummaryView, useSummaryState } from '../useSummaryState';
import './SummaryNoticeContent.scss';

export interface SummaryNoticeContentProps {
  onView?: () => void;
}

export function SummaryNoticeContent(props: SummaryNoticeContentProps) {
  const { onView } = props;
  const { t } = useI18n();
  const isPC = getPlatform() === 'pc';
  const {
    summary,
    summaryRecord,
    summaryDate,
    summaryDuration,
    summaryAttendees,
  } = useSummaryState();

  const roomID = summaryRecord?.roomID;
  const roomIDText = roomID ? `${t('Invitation.RoomID')} ${roomID}` : '';
  const noticeMeta = [summaryAttendees, summaryDuration, roomIDText].filter(Boolean).join(' · ');

  const iconSize = isPC ? 14 : 16;

  return (
    <div className={['summary-notice-panel', !isPC ? 'is-mobile' : ''].filter(Boolean).join(' ')}>
      {!isPC ? (
        <div className="summary-notice-title" title={summaryRecord?.roomName}>
          {summaryRecord?.roomName}
        </div>
      ) : null}
      {summaryDate || noticeMeta ? (
        <div className="summary-notice-info">
          {summaryDate ? (
            <div className="summary-notice-row">
              <IconCalendar size={iconSize} color="var(--rk-text-tertiary)" />
              <span className="summary-notice-row-text">{summaryDate}</span>
            </div>
          ) : null}
          {noticeMeta ? (
            <div className="summary-notice-row">
              <IconMembers size={iconSize} color="var(--rk-text-tertiary)" />
              <span className="summary-notice-row-text">{noticeMeta}</span>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className={['summary-notice-footer', !summary.finished ? 'is-generating' : ''].filter(Boolean).join(' ')}>
        <div className="summary-notice-actions">
          <button
            type="button"
            className="summary-notice-dismiss"
            onClick={() => setSummaryView('closed')}
          >
            {t('Summary.Ignore')}
          </button>
          <button
            type="button"
            className="summary-notice-open"
            onClick={() => onView?.()}
          >
            {t('Summary.ViewShort')}
          </button>
        </div>
        <div className="summary-notice-pending">
          <span>{t('Summary.GeneratingWait')}</span>
          <span className="summary-notice-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>
        </div>
      </div>
    </div>
  );
}

export default SummaryNoticeContent;
