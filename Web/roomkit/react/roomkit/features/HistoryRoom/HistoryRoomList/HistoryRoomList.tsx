import { IconChevron, IconMinutes, TUITooltip } from '../../../base';
import { useI18n } from '../../../i18n';
import { formatTimestampToTime } from '../../../utils/formatTimestamp';
import {
  formatHistoryRoomDuration,
  useHistoryRoomState,
} from '../useHistoryRoomState';
import type { HistoryRoomRecord } from '../useHistoryRoomState';
import './HistoryRoomList.scss';

export interface HistoryRoomListProps {
  mobile?: boolean;
  onSelect?: (record: HistoryRoomRecord) => void;
}

function getDayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function HistoryRoomList(props: HistoryRoomListProps) {
  const { mobile, onSelect } = props;
  const { t, language } = useI18n();
  const { historyRoomList } = useHistoryRoomState();

  const groupsByDay = new Map<string, HistoryRoomRecord[]>();
  for (const record of historyRoomList) {
    const dayKey = getDayKey(new Date(record.startTime));
    const records = groupsByDay.get(dayKey);
    if (records) {
      records.push(record);
    } else {
      groupsByDay.set(dayKey, [record]);
    }
  }

  function dayHeading(record: HistoryRoomRecord): { label: string; extra: string } {
    const date = new Date(record.startTime);
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const dateText = date.toLocaleDateString(language, {
      year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
      month: 'short',
      day: 'numeric',
    });
    if (getDayKey(date) === getDayKey(today)) {
      return { label: t('Calendar.Today'), extra: dateText };
    }
    if (getDayKey(date) === getDayKey(yesterday)) {
      return { label: t('Calendar.Yesterday'), extra: dateText };
    }
    return {
      label: dateText,
      extra: date.toLocaleDateString(language, { weekday: 'short' }),
    };
  }

  const groups = Array.from(groupsByDay, ([key, records]) => ({
    key,
    records,
    heading: dayHeading(records[0]),
  }));

  function hostLabel(record: HistoryRoomRecord): string {
    return record.hostName ? `${t('RoomInfo.Host')} ${record.hostName}` : '';
  }

  function guestsLabel(record: HistoryRoomRecord): string {
    if (!record.attendees.length) {
      return '';
    }
    const names = record.attendees.join(t('Schedule.NameSep'));
    const key = record.totalCount > record.attendees.length + 1 ? 'HistoryRoom.MoreGuests' : 'HistoryRoom.Guests';
    return t(key, { names });
  }

  return (
    <div className={['history-room-list', mobile ? 'is-mobile' : ''].filter(Boolean).join(' ')}>
      {!groups.length ? (
        <div className="history-room-list-empty" role="status">
          {t('HistoryRoom.Empty')}
        </div>
      ) : null}
      {groups.map(group => (
        <section key={group.key} className="history-room-group">
          <h3 className="history-room-day">
            {group.heading.label}
            <span>{group.heading.extra}</span>
          </h3>
          <div className="history-room-day-card">
            {group.records.map(record => (
              <div
                key={record.id}
                className="history-room-row"
                role="button"
                tabIndex={0}
                onClick={() => onSelect?.(record)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect?.(record);
                  }
                }}
              >
                <span className="history-room-time">{formatTimestampToTime(record.startTime, 'HH:mm')}</span>
                <span className="history-room-length">{formatHistoryRoomDuration(record)}</span>
                <strong className="history-room-subject" title={record.roomName}>{record.roomName}</strong>
                <span className="history-room-meta">
                  {hostLabel(record) ? <span className="history-room-host">{hostLabel(record)}</span> : null}
                  {!mobile && guestsLabel(record) ? <span className="history-room-guests">{guestsLabel(record)}</span> : null}
                  <span className="history-room-attendees">{t('HistoryRoom.TotalPeople', { count: record.totalCount })}</span>
                </span>
                {record.summaryStatus !== 'none' ? (
                  <span className="history-room-badges">
                    {record.summaryStatus === 'generating' ? (
                      <span className="history-room-generating">
                        <span className="history-room-generating-ring" aria-hidden="true" />
                        <span>{t('HistoryRoom.Generating')}</span>
                      </span>
                    ) : null}
                    {record.summaryStatus === 'ready' ? (
                      <TUITooltip content={t('Summary.ShortTitle')} placement="top" disabled={mobile}>
                        <span className="history-room-badge-icon" role="img" aria-label={t('Summary.ShortTitle')}>
                          <IconMinutes size={18} />
                        </span>
                      </TUITooltip>
                    ) : null}
                  </span>
                ) : null}
                {!mobile ? <IconChevron className="history-room-next" size={16} aria-hidden="true" /> : null}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export default HistoryRoomList;
