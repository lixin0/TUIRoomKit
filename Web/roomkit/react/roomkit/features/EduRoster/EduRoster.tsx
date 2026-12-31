import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  IconClose,
  IconMembers,
  IconSearch,
  IconSearchEmpty,
  TUIAvatar,
  TUIDialog,
  TUIInput,
  TUIList,
  TUISwitch,
  useI18n,
} from '../../base';
import { useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-react/room';
import type { RoomParticipant, RoomUser } from 'tuikit-atomicx-react/room';
import { readTrophyCount } from '../EduTools/Trophy/trophyActions';
import type { EduSmallClassStage } from '../EduTools/useEduSmallClassStage';
import {
  matchesParticipantQuery,
  participantDisplayName,
  useParticipantAutoLoad,
  useParticipantPermission,
  useRoomControls,
} from '../Participants/participantData';
import EduRosterRow from './EduRosterRow';
import { useRoomControlActions } from '../Participants/participantActions';
import type { EduRosterColumnKey, EduRosterRowData } from './EduRosterRow';
import './EduRoster.scss';
import './EduRoster.global.scss';

/**
 * EDU 1v1 class roster dialog, from the interaction design
 * (ClassRoster-edu). Only the education scene uses it, so the roster logic
 * lives here in the components instead of the shared participants data
 * layer: this file owns the member source, search, sorting
 * and the footer; the row component owns its own cell states. Shared
 * member-domain pieces (list loading, permissions, display names, search
 * matching) are imported from the participants data layer.
 *
 * The shell is TUIDialog with its spacing zeroed (EduRoster.global.scss) so the
 * content owns the whole panel; the body is tools + fixed header row + TUIList for
 * the scrolling rows.
 */

export interface EduRosterProps {
  open: boolean;
  showMuteAll?: boolean;
  stage?: EduSmallClassStage;
  onUpdateOpen?: (open: boolean) => void;
}

type EduRosterSortKey = 'name' | 'trophy';

/** Placeholder ids left behind when a booked profile cannot be resolved. */
const INVALID_USER_ID = /#|not[_-]?found/i;

export function EduRoster(props: EduRosterProps) {
  const { open, stage, onUpdateOpen } = props;
  const { t, language } = useI18n();

  function onOpenChange(next: boolean): void {
    onUpdateOpen?.(next);
  }

  useParticipantAutoLoad();
  const { currentRoom, getScheduledAttendees } = useRoomStore();
  const loadAttendees = useRef(getScheduledAttendees);
  loadAttendees.current = getScheduledAttendees;
  const [scheduledAttendees, setScheduledAttendees] = useState<RoomUser[]>([]);
  const loadedRoomID = useRef('');
  const roomID = currentRoom?.roomID ?? '';

  useEffect(() => {
    if (!open || !roomID) return undefined;
    let cancelled = false;
    if (loadedRoomID.current !== roomID) {
      loadedRoomID.current = roomID;
      setScheduledAttendees([]);
    }
    const collected: RoomUser[] = [];
    (async () => {
      try {
        let cursor = '';
        do {
          // The next page cursor comes back from this request, so the pages cannot run together.
          // eslint-disable-next-line no-await-in-loop
          const page = await loadAttendees.current({ roomID, cursor });
          if (cancelled) return;
          collected.push(...page.attendees);
          cursor = page.cursor;
        } while (cursor);
        if (!cancelled) setScheduledAttendees(collected);
      } catch (error) {
        console.error('[EduRoster] Failed to load scheduled attendees:', error);
        if (!cancelled) setScheduledAttendees([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, roomID]);
  const { localParticipant, participantList } = useRoomParticipantStore();
  const { isLocal, isRoomOwner, canManageMembers } = useParticipantPermission();
  const { microphoneControl } = useRoomControls();
  const { toggleAllMicrophone } = useRoomControlActions({ education: true });

  const baseColumns: EduRosterColumnKey[] = stage
    ? ['on-stage', 'board', 'mic', 'cam', 'hand-up', 'trophy']
    : ['board', 'mic', 'cam', 'trophy'];
  const columns: EduRosterColumnKey[] = isRoomOwner ? [...baseColumns, 'mute', 'kick'] : baseColumns;

  // Search and sorting, driven by the header carets.
  const [searchKeyword, setSearchKeyword] = useState('');
  const [sortKey, setSortKey] = useState<EduRosterSortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);

  /** Switch column on caret click, or flip direction when the header is clicked. */
  function setSort(key: EduRosterSortKey, direction?: 'asc' | 'desc') {
    if (direction === 'asc' || direction === 'desc') {
      setSortKey(key);
      setSortAsc(direction === 'asc');
      return;
    }
    if (sortKey === key) {
      setSortAsc(!sortAsc);
      return;
    }
    setSortKey(key);
    // The trophy list reads best from most awards down.
    setSortAsc(key !== 'trophy');
  }

  /** The room owner (teacher) is pinned on top; students follow below. */
  const teacherId = currentRoom?.roomOwner?.userID ?? '';
  const members = useMemo(() => {
    const others = participantList.filter(item => item.userID !== localParticipant?.userID);
    return localParticipant ? [localParticipant, ...others] : others;
  }, [localParticipant, participantList]);

  function compareMembers(left: RoomParticipant, right: RoomParticipant): number {
    let result = 0;
    if (sortKey === 'trophy') {
      result = readTrophyCount(left) - readTrophyCount(right);
    }
    if (!result) {
      result = participantDisplayName(left).localeCompare(participantDisplayName(right), 'zh');
    }
    return sortAsc ? result : -result;
  }

  const toRow = (participant: RoomParticipant, isTeacher = false): EduRosterRowData => {
    const isSelf = isLocal(participant);
    return {
      participant,
      userID: participant.userID,
      name: participantDisplayName(participant),
      avatarUrl: participant.avatarURL || '',
      isSelf,
      isTeacher,
      isOffline: false,
      trophyCount: readTrophyCount(participant),
    };
  };
  /** Booked students still outside the room. Joining removes them from this list. */
  const presentIds = new Set(members.map(item => item.userID));
  const seenAbsentIds = new Set<string>();
  const absentMembers = scheduledAttendees.flatMap((user) => {
    const userID = user.userID.trim();
    if (!userID || seenAbsentIds.has(userID) || presentIds.has(userID) || userID === teacherId) return [];
    if (INVALID_USER_ID.test(userID)) return [];
    seenAbsentIds.add(userID);
    return [{
      userID,
      name: (user.userName || userID).trim() || userID,
      avatarUrl: user.avatarURL || '',
    }];
  });
  const studentRows = members
    .filter(item => item.userID !== teacherId)
    .filter(participant => matchesParticipantQuery(participant, searchKeyword))
    .sort(compareMembers)
    .map(participant => toRow(participant));
  // Offline students stay under everyone in the room. Sorting only reorders
  // that group; it never pulls a missing student above one who has joined.
  const absentRows = absentMembers
    .filter((member) => {
      const keyword = searchKeyword.trim().toLowerCase();
      if (!keyword) return true;
      return member.name.toLowerCase().includes(keyword) || member.userID.toLowerCase().includes(keyword);
    })
    .sort((left, right) => {
      const result = left.name.localeCompare(right.name, 'zh');
      return sortAsc ? result : -result;
    })
    .map((member): EduRosterRowData => ({
      userID: member.userID,
      name: member.name,
      avatarUrl: member.avatarUrl,
      isSelf: false,
      isTeacher: false,
      isOffline: true,
      trophyCount: 0,
    }));
  // The teacher stays pinned first and is exempt from the column sorting.
  const teacherParticipant = members.find(item => item.userID === teacherId);
  const teacherRows = teacherParticipant && matchesParticipantQuery(teacherParticipant, searchKeyword)
    ? [toRow(teacherParticipant, true)]
    : [];
  const rows = [...teacherRows, ...studentRows, ...absentRows];

  const isSearchEmpty = Boolean(searchKeyword.trim()) && rows.length === 0;

  /** Split the description around the query so the keyword can be marked without innerHTML. */
  const searchEmptyCopy = (() => {
    const query = searchKeyword.trim();
    const marker = '\u0000';
    const text = t('Participants.SearchEmptyDesc', { query: marker });
    const splitAt = text.indexOf(marker);
    if (splitAt < 0) {
      return { before: text, query, after: '' };
    }
    return {
      before: text.slice(0, splitAt),
      query,
      after: text.slice(splitAt + marker.length),
    };
  })();
  /** In-room members over in-room plus booked students who have not entered. */
  const onlineCount = members.length;
  const totalCount = onlineCount + absentMembers.length;
  const joinedCountLabel = `(${onlineCount}/${totalCount})`;
  const attendanceLabel = t('Education.Roster.Attendance', { online: onlineCount, total: totalCount });

  /** Footer: the room owner record carries name and avatar. */
  const teacher = {
    name: currentRoom?.roomOwner?.userName || currentRoom?.roomOwner?.userID || '',
    avatarUrl: currentRoom?.roomOwner?.avatarURL || '',
  };

  function columnLabel(column: EduRosterColumnKey): string {
    switch (column) {
      case 'on-stage':
        return t('Education.Roster.Stage');
      case 'hand-up':
        return t('Education.Roster.Hand');
      case 'mic':
        return t('Education.Roster.Microphone');
      case 'cam':
        return t('Education.Roster.Camera');
      case 'trophy':
        return t('Education.Roster.Trophy');
      case 'board':
        return t('Education.Roster.Authorize');
      case 'mute':
        return t('Education.Roster.Mute');
      case 'kick':
        return t('Education.Roster.Remove');
      default:
        return column;
    }
  }

  return (
    <TUIDialog
      open={open}
      width="min(860px, calc(100vw - 40px))"
      confirmText=""
      cancelText=""
      onUpdateOpen={onOpenChange}
      headerSlot={(
        <div className="edu-roster-head">
          <h2 className="edu-roster-title">
            {t('Education.Roster.Title')}
          </h2>
          <button
            className="edu-roster-close"
            type="button"
            aria-label={t('Education.Roster.Close')}
            onClick={() => onOpenChange(false)}
          >
            <IconClose size={12} />
          </button>
        </div>
      )}
      footerSlot={(
        <div className="edu-roster-foot">
          <TUIAvatar className="edu-roster-foot-avatar" src={teacher.avatarUrl} alt={teacher.name} size={24} />
          <span className="edu-roster-foot-attend">{attendanceLabel}</span>
          {props.showMuteAll && canManageMembers && (
            <label className="edu-roster-mute-all">
              <span>{t('Participants.MuteAll')}</span>
              <TUISwitch size="sm" modelValue={microphoneControl.active} aria-label={t('Participants.MuteAll')} onChange={toggleAllMicrophone} />
            </label>
          )}
        </div>
      )}
    >
      <div className={`edu-roster-body${language.toLowerCase().startsWith('zh') ? '' : ' is-en'}`} style={{ '--edu-roster-cols': String(columns.length) } as CSSProperties}>
        <div className="edu-roster-tools">
          <span className="edu-roster-tab">
            {t('Education.Roster.Members')}
            <em className="edu-roster-count">{joinedCountLabel}</em>
          </span>
          <TUIInput
            modelValue={searchKeyword}
            className="edu-roster-search"
            size="sm"
            placeholder={t('Education.Roster.Search')}
            maxlength={32}
            clearable
            onUpdateModelValue={value => setSearchKeyword(String(value ?? ''))}
            prefixSlot={<IconSearch size={13} />}
          />
        </div>

        <div className="edu-roster-table">
          <div className="edu-roster-row is-head">
            <button
              className={['edu-roster-sort', sortKey === 'name' ? 'is-active' : ''].filter(Boolean).join(' ')}
              type="button"
              onClick={() => setSort('name')}
            >
              {t('Education.Roster.Members')}
            </button>
            {columns.map(column => (column !== 'trophy'
              ? <span key={column} className="edu-roster-head-cell">{columnLabel(column)}</span>
              : (
                <span
                  key={column}
                  className={['edu-roster-sort-wrap', sortKey === 'trophy' ? 'is-active' : ''].filter(Boolean).join(' ')}
                >
                  <button
                    className={['edu-roster-sort', sortKey === 'trophy' ? 'is-active' : ''].filter(Boolean).join(' ')}
                    type="button"
                    onClick={() => setSort('trophy')}
                  >
                    {columnLabel(column)}
                  </button>
                  <span className="edu-roster-sort-carets">
                    <button
                      className={['edu-roster-sort-caret', sortKey === 'trophy' && sortAsc ? 'is-on' : ''].filter(Boolean).join(' ')}
                      type="button"
                      aria-label={t('Education.Roster.SortAsc', { label: columnLabel(column) })}
                      onClick={() => setSort('trophy', 'asc')}
                    />
                    <button
                      className={['edu-roster-sort-caret is-desc', sortKey === 'trophy' && !sortAsc ? 'is-on' : ''].filter(Boolean).join(' ')}
                      type="button"
                      aria-label={t('Education.Roster.SortDesc', { label: columnLabel(column) })}
                      onClick={() => setSort('trophy', 'desc')}
                    />
                  </span>
                </span>
              )))}
          </div>

          <TUIList
            className="edu-roster-list"
            variant="plain"
            height="100%"
            itemHeight={40}
            emptySlot={(
              <div className={['edu-roster-empty', isSearchEmpty ? 'is-search' : ''].filter(Boolean).join(' ')}>
                {isSearchEmpty
                  ? (
                    <>
                      <IconSearchEmpty className="edu-roster-empty-art" />
                      <div className="edu-roster-empty-title">
                        {t('Participants.SearchEmpty')}
                      </div>
                      <div className="edu-roster-empty-desc">
                        {searchEmptyCopy.before}
                        <mark>{searchEmptyCopy.query}</mark>
                        {searchEmptyCopy.after}
                      </div>
                      <button className="edu-roster-empty-clear" type="button" onClick={() => setSearchKeyword('')}>
                        {t('Participants.ClearSearch')}
                      </button>
                    </>
                  )
                  : (
                    <>
                      <IconMembers className="edu-roster-empty-icon" size={40} />
                      <span className="edu-roster-empty-text">{t('Participants.Empty')}</span>
                    </>
                  )}
              </div>
            )}
          >
            {rows.map(row => (
              <EduRosterRow
                key={row.userID}
                row={row}
                columns={columns}
                isTeacher={isRoomOwner}
                stage={stage}
              />
            ))}
          </TUIList>
        </div>
      </div>
    </TUIDialog>
  );
}

export default EduRoster;
