import { TUIAvatar } from '../../../base';
import { useI18n } from '../../../i18n';
import {
  formatHistoryRoomDate,
  formatHistoryRoomDuration,
  formatHistoryRoomTimeRange,
} from '../useHistoryRoomState';
import type { HistoryRoomRecord } from '../useHistoryRoomState';
import './HistoryRoomInfo.scss';

export interface HistoryRoomInfoProps {
  record: HistoryRoomRecord;
  mobile?: boolean;
  showTitle?: boolean;
  sheet?: boolean;
  summaryOnly?: boolean;
}

export function HistoryRoomInfo(props: HistoryRoomInfoProps) {
  const { record, mobile, showTitle, sheet, summaryOnly } = props;
  const { t, language } = useI18n();
  const isZh = language.toLowerCase().startsWith('zh');
  const dateText = formatHistoryRoomDate(record);
  const timeRangeText = formatHistoryRoomTimeRange(record);
  const durationText = formatHistoryRoomDuration(record);
  const attendeeNames = record.attendees.join(t('Schedule.NameSep'));
  const countLabel = t(
    record.attendees.length && isZh ? 'Schedule.MembersMore' : 'HistoryRoom.TotalPeople',
    { count: record.totalCount },
  );
  const mobileAttendeesText = [attendeeNames, countLabel].filter(Boolean).join(' ');

  return (
    <section
      className={[
        'history-room-info',
        mobile ? 'is-mobile' : '',
        sheet ? 'is-sheet' : '',
        summaryOnly ? 'is-summary-only' : '',
      ].filter(Boolean).join(' ')}
      aria-label={t('HistoryRoom.Info')}
    >
      {showTitle ? (
        <div className="history-room-info-heading">
          <h1>{record.roomName}</h1>
          <span className="history-room-info-tag">{t('HistoryRoom.Ended')}</span>
        </div>
      ) : null}
      <dl className="history-room-info-list">
        <div className="history-room-info-row">
          <dt>{t('RoomInfo.Host')}</dt>
          <dd className="history-room-info-host">
            {record.hostName ? (
              <TUIAvatar
                size={mobile ? 22 : 24}
                src={record.hostAvatarUrl}
                alt={record.hostName}
                title={record.hostName}
              />
            ) : null}
            <span>{record.hostName || '—'}</span>
          </dd>
        </div>
        <div className="history-room-info-row">
          <dt>{t('Invitation.Time')}</dt>
          <dd>
            <span className="history-room-info-date">{dateText}</span>
            {' '}
            <span>{timeRangeText}</span>
            <span className="history-room-info-duration">· {durationText}</span>
          </dd>
        </div>
        <div className="history-room-info-row">
          <dt>{t('Invitation.RoomID')}</dt>
          <dd>{record.roomID}</dd>
        </div>
        <div className="history-room-info-row">
          <dt>{t('Schedule.ShareAttendees')}</dt>
          {mobile ? (
            <dd>{mobileAttendeesText}</dd>
          ) : (
            <dd className="history-room-info-people">
              {attendeeNames ? <span className="history-room-info-names">{attendeeNames}</span> : null}
              <span className="history-room-info-count">{countLabel}</span>
            </dd>
          )}
        </div>
      </dl>
    </section>
  );
}

export default HistoryRoomInfo;
