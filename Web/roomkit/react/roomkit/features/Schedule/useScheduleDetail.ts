/* eslint-disable no-await-in-loop */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { RoomStatus, useLoginStore, useRoomStore } from 'tuikit-atomicx-react/room';
import type { RoomInfo, RoomUser } from 'tuikit-atomicx-react/room';
import { TUIToast } from '../../base';
import { t, useI18n } from '../../i18n';
import { copyTextToClipboard, formatCopyFields } from '../../utils/clipboard';
import {
  dateKey,
  durationLabel,
  formatScheduleDate,
  formatScheduleRange,
  formatTime,
  localTimezone,
  roomShareLink,
  timezoneLabel,
} from './SchedulePanel/scheduleUtils';

// The atomicx React snapshot is read-only, so loaded rosters and passwords are layered on top of it.
let roomPatches: Record<string, Partial<RoomInfo>> = {};
const roomPatchListeners = new Set<() => void>();
function subscribeRoomPatches(listener: () => void) {
  roomPatchListeners.add(listener);
  return () => {
    roomPatchListeners.delete(listener);
  };
}
function getRoomPatches() {
  return roomPatches;
}
function patchRoom(roomID: string, patch: Partial<RoomInfo>) {
  roomPatches = { ...roomPatches, [roomID]: { ...roomPatches[roomID], ...patch } };
  roomPatchListeners.forEach(listener => listener());
}
export function withRoomPatch(room: RoomInfo): RoomInfo {
  return roomPatches[room.roomID] ? { ...room, ...roomPatches[room.roomID] } : room;
}
type ScheduleDetailRoomApi = Pick<
  ReturnType<typeof useRoomStore>,
  'getScheduledAttendees' | 'getRoomInfo' | 'cancelScheduledRoom'
>;
let boundDetailRoomApi: ScheduleDetailRoomApi | null = null;
function getDetailRoomApi(): ScheduleDetailRoomApi {
  return boundDetailRoomApi ?? useRoomStore();
}

export function useScheduledRoomList(): RoomInfo[] {
  const roomState = useRoomStore();
  boundDetailRoomApi = roomState;
  const { scheduledRoomList } = roomState;
  const patches = useSyncExternalStore(subscribeRoomPatches, getRoomPatches, getRoomPatches);
  return useMemo(
    () => scheduledRoomList.map(room => (patches[room.roomID] ? { ...room, ...patches[room.roomID] } : room)),
    [scheduledRoomList, patches],
  );
}
export async function getScheduledRoomDetail(
  roomID: string,
  withAttendees = true,
  currentRoomID?: () => string,
) {
  const roomApi = getDetailRoomApi();
  try {
    const attendees: RoomUser[] = [];
    if (withAttendees) {
      let cursor = '';
      do {
        const page = await roomApi.getScheduledAttendees({ roomID, cursor });
        attendees.push(...page.attendees);
        ({ cursor } = page);
      } while (cursor);
      if (!currentRoomID) patchRoom(roomID, { scheduleAttendees: attendees });
    }
    const info = await roomApi.getRoomInfo({ roomID });
    if (!currentRoomID || roomID === currentRoomID()) {
      patchRoom(roomID, {
        ...(currentRoomID && withAttendees ? { scheduleAttendees: attendees } : {}),
        password: info.password || '',
      });
    }
  } catch (err) {
    console.error('[Schedule] Failed to load meeting detail:', err);
  }
}
export async function cancelScheduledRoom({ roomID }: { roomID: string }): Promise<boolean> {
  try {
    await getDetailRoomApi().cancelScheduledRoom({ roomID });
    TUIToast.success(t('Schedule.Cancelled'));
    return true;
  } catch (err) {
    console.error('[Schedule] Failed to cancel scheduled room:', err);
    TUIToast.error(t('Schedule.CancelFailed'));
    return false;
  }
}
export function useScheduledRoomActions(
  onEdit: (meeting: RoomInfo) => void,
  scheduledRoomList: RoomInfo[],
) {
  boundDetailRoomApi = useRoomStore();
  const { loginUserInfo } = useLoginStore();
  const hostName = loginUserInfo?.nickname?.trim() || loginUserInfo?.userID || '';
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [shareMode, setShareMode] = useState<'invite' | 'detail'>('invite');
  const [shareRoomID, setShareRoomID] = useState('');
  const shareMeeting = scheduledRoomList.find(room => room.roomID === shareRoomID);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [cancelMeeting, setCancelMeeting] = useState<RoomInfo>();
  const [isCancelling, setIsCancelling] = useState(false);
  const isCancellingRef = useRef(false);
  const listRef = useRef(scheduledRoomList);
  listRef.current = scheduledRoomList;
  async function openShare(meeting: RoomInfo, mode: 'invite' | 'detail') {
    await getScheduledRoomDetail(meeting.roomID, mode === 'detail');
    setShareRoomID(meeting.roomID);
    setShareMode(mode);
    setIsShareOpen(true);
  }
  async function editScheduledRoom(meeting: RoomInfo) {
    await getScheduledRoomDetail(meeting.roomID);
    onEdit(withRoomPatch(listRef.current.find(room => room.roomID === meeting.roomID) ?? meeting));
  }
  function openCancel(meeting: RoomInfo) {
    setCancelMeeting(meeting);
    setIsCancelOpen(true);
  }
  async function confirmCancel() {
    if (!cancelMeeting || isCancellingRef.current) return;
    isCancellingRef.current = true;
    setIsCancelling(true);
    try {
      if (await cancelScheduledRoom({ roomID: cancelMeeting.roomID })) {
        setIsCancelOpen(false);
        setCancelMeeting(undefined);
      }
    } finally {
      isCancellingRef.current = false;
      setIsCancelling(false);
    }
  }
  return {
    isShareOpen, setIsShareOpen, shareMeeting, shareMode, hostName,
    isCancelOpen, setIsCancelOpen, isCancelling, openShare, editScheduledRoom, openCancel, confirmCancel,
  };
}
function useCopyFeedback(resetAfterMs: number) {
  const [copiedFieldKey, setCopiedFieldKey] = useState('');
  const copyFeedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(copyFeedbackTimer.current), []);
  function showCopyFeedback(fieldKey: string) {
    setCopiedFieldKey(fieldKey);
    clearTimeout(copyFeedbackTimer.current);
    copyFeedbackTimer.current = setTimeout(() => {
      setCopiedFieldKey('');
    }, resetAfterMs);
  }
  return { copiedFieldKey, setCopiedFieldKey, showCopyFeedback };
}
function getScheduleAttendees(meeting?: RoomInfo | null) {
  return (meeting?.scheduleAttendees ?? [])
    .filter(user => user.userID && !/#|not[_-]?found/i.test(user.userID))
    .map(user => ({ ...user, userName: user.userName.trim() || user.userID }));
}
function getScheduleCopyFields(roomID: string, password: string, passwordLabel: string) {
  return [
    { key: 'roomID', label: t('Invitation.RoomID'), value: roomID, copyLabel: t('Schedule.CopyRoomID') },
    ...(password ? [{ key: 'password', label: passwordLabel, value: password, copyLabel: t('Schedule.CopyPassword') }] : []),
    { key: 'link', label: t('Invitation.Link'), value: roomShareLink(roomID), copyLabel: t('Schedule.CopyLink') },
  ];
}
export function useScheduleDetail(
  roomID: string,
  emit: { onBack?: () => void; onCancelled?: (roomID: string) => void },
) {
  useI18n();
  const scheduledRoomList = useScheduledRoomList();
  const { loginUserInfo } = useLoginStore();
  const [page, setPage] = useState<'detail' | 'members'>('detail');
  const [attendeeQuery, setAttendeeQuery] = useState('');
  const { copiedFieldKey, setCopiedFieldKey, showCopyFeedback } = useCopyFeedback(1800);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const isCancellingRef = useRef(false);
  const isClosedLocallyRef = useRef(false);
  const roomIDRef = useRef(roomID);
  roomIDRef.current = roomID;
  const emitRef = useRef(emit);
  emitRef.current = emit;
  const meeting = scheduledRoomList.find(room => room.roomID === roomID);
  const currentUserId = loginUserInfo?.userID ?? '';
  const isSelfHost = !!currentUserId && meeting?.roomOwner?.userID === currentUserId;
  const host = (() => {
    const owner = meeting?.roomOwner;
    const userID = owner?.userID ?? '';
    const attendee = meeting?.scheduleAttendees?.find(user => user.userID === userID);
    const self = isSelfHost ? loginUserInfo : undefined;
    return {
      userID,
      userName: owner?.userName || self?.nickname || attendee?.userName || userID,
      avatarUrl: owner?.avatarURL || self?.avatarURL || attendee?.avatarURL || '',
    };
  })();
  const scheduleAttendees = getScheduleAttendees(meeting)
    .map(user => ({ ...user, isHost: user.userID === host.userID }));
  const keyword = attendeeQuery.trim().toLowerCase();
  const filteredAttendees = keyword
    ? scheduleAttendees.filter(user => user.userName.toLowerCase().includes(keyword))
    : scheduleAttendees;
  const attendeeCountText = t(
    scheduleAttendees.length > 3 ? 'Schedule.MembersMore' : 'Schedule.MembersCount',
    { count: scheduleAttendees.length },
  );
  const canManage = isSelfHost
    && meeting?.roomStatus === RoomStatus.Scheduled
    && (meeting.scheduledEndTime ?? 0) * 1000 > Date.now();
  const scheduledStartTimeMs = (meeting?.scheduledStartTime ?? 0) * 1000;
  const startText = `${formatScheduleDate(dateKey(new Date(scheduledStartTimeMs)))} ${formatTime(scheduledStartTimeMs)}`;
  const start = meeting?.scheduledStartTime ?? 0;
  const durationText = durationLabel(Math.max(0, Math.round(((meeting?.scheduledEndTime ?? start) - start) / 60)));
  const timeFields = [
    { label: t('Schedule.StartTime'), value: startText },
    { label: t('Schedule.Duration'), value: durationText },
    { label: t('Schedule.Timezone'), value: timezoneLabel(localTimezone()) },
  ];
  const password = meeting?.password?.trim() ?? '';
  const copyFields = getScheduleCopyFields(roomID, password, t('Schedule.Password'))
    .map(field => ({ ...field, display: field.key === 'roomID' ? field.value.replace(/(\d{3})(?=\d)/g, '$1 ') : field.value }));
  async function copyField(key: string, value: string) {
    try {
      await copyTextToClipboard(value);
      showCopyFeedback(key);
    } catch {
      TUIToast.error(t('Schedule.CopyFailed'));
    }
  }
  async function copyInvite() {
    if (!meeting) return;
    const text = formatCopyFields([
      { label: t('Invitation.RoomName'), value: meeting.roomName },
      { label: t('Schedule.StartTime'), value: startText },
      ...copyFields,
    ]);
    try {
      await copyTextToClipboard(text);
      TUIToast.success(t('Schedule.InviteCopied'));
    } catch {
      TUIToast.error(t('Schedule.CopyFailed'));
    }
  }
  function openMembers() {
    setAttendeeQuery('');
    setPage('members');
  }
  function handleMeetingCommand(command: string | number) {
    if (command === 'cancel') setIsCancelOpen(true);
  }
  async function confirmCancel() {
    if (isCancellingRef.current) return;
    isCancellingRef.current = true;
    setIsCancelling(true);
    isClosedLocallyRef.current = true;
    try {
      if (await cancelScheduledRoom({ roomID })) {
        setIsCancelOpen(false);
        emitRef.current.onCancelled?.(roomID);
      } else {
        isClosedLocallyRef.current = false;
      }
    } finally {
      isCancellingRef.current = false;
      setIsCancelling(false);
    }
  }
  const previousMeetingRef = useRef(meeting);
  useEffect(() => {
    const previous = previousMeetingRef.current;
    previousMeetingRef.current = meeting;
    if (!previous || meeting || isClosedLocallyRef.current) return;
    TUIToast.info(t('Schedule.NotFound'));
    emitRef.current.onBack?.();
  }, [meeting]);
  useEffect(() => {
    setPage('detail');
    setAttendeeQuery('');
    setCopiedFieldKey('');
    if (roomID) void getScheduledRoomDetail(roomID, true, () => roomIDRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomID]);
  return {
    page, setPage, attendeeQuery, setAttendeeQuery, copiedFieldKey, isCancelOpen, setIsCancelOpen, isCancelling,
    meeting, host, scheduleAttendees, filteredAttendees, attendeeCountText, canManage, timeFields,
    copyFields, copyField, copyInvite, openMembers, handleMeetingCommand, confirmCancel,
  };
}
interface ScheduleShareProps {
  open: boolean;
  meeting?: RoomInfo | null;
  mode?: 'invite' | 'success' | 'detail';
  hostName?: string;
}
export function useScheduleShare(props: ScheduleShareProps) {
  useI18n();
  const { copiedFieldKey, setCopiedFieldKey, showCopyFeedback } = useCopyFeedback(1600);
  const mode = props.mode ?? 'invite';
  const timeText = formatScheduleRange(props.meeting?.scheduledStartTime ?? 0, props.meeting?.scheduledEndTime ?? 0);
  const copyFields = props.meeting
    ? getScheduleCopyFields(props.meeting.roomID, props.meeting.password || '', t('Invitation.Password'))
    : [];
  const title = (() => {
    if (mode === 'detail') {
      return t('Schedule.ShareTitleDetail');
    }
    if (mode === 'success') {
      return t('Schedule.ShareTitleSuccess');
    }
    const host = props.hostName?.trim();
    return host
      ? t('Schedule.ShareTitleInvite', { name: host })
      : t('Schedule.ShareTitleInvitePlain');
  })();
  const attendeeNames = getScheduleAttendees(props.meeting).map(user => user.userName);
  const attendeeNamesText = attendeeNames.join(t('Schedule.NameSep'));
  const attendeeCountText = t('Schedule.AttendeeCount', { count: attendeeNames.length });
  const attendeeNamesTitle = attendeeNamesText ? `${attendeeCountText}：${attendeeNamesText}` : '';
  useEffect(() => {
    if (!props.open) {
      setCopiedFieldKey('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.open]);
  async function copyField(kind: string, value: string) {
    if (!value) {
      return;
    }
    try {
      await copyTextToClipboard(value);
      showCopyFeedback(kind);
    } catch {
      setCopiedFieldKey('');
      TUIToast.error(t('Schedule.CopyFailed'));
    }
  }
  const detailFields = [
    { label: t('Invitation.RoomName'), value: props.meeting?.roomName ?? '' },
    { label: t('Invitation.Time'), value: timeText },
  ];
  function copyAll() {
    if (!props.meeting) return;
    void copyField('all', formatCopyFields([...detailFields, ...copyFields]));
  }
  return {
    copiedFieldKey, mode, title, detailFields, copyFields, attendeeNamesText, attendeeCountText, attendeeNamesTitle, copyField, copyAll,
  };
}
