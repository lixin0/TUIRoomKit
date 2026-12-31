/* eslint-disable no-await-in-loop */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { RoomStatus, useLoginStore, useRoomStore } from 'tuikit-atomicx-vue3/room';
import type { RoomInfo, RoomUser } from 'tuikit-atomicx-vue3/room';
import { TUIToast, t } from '../../base';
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

type ScheduleDetail = Pick<RoomInfo, 'roomID' | 'password' | 'scheduleAttendees'>;

export async function getScheduledRoomDetail(
  roomID: string,
  withAttendees = true,
  currentRoomID?: () => string,
) {
  const roomState = useRoomStore();
  const detail: ScheduleDetail = { roomID };
  try {
    const attendees: RoomUser[] = [];
    if (withAttendees) {
      let cursor = '';
      do {
        const page = await roomState.getScheduledAttendees({ roomID, cursor });
        attendees.push(...page.attendees);
        ({ cursor } = page);
      } while (cursor);
      if (!currentRoomID) detail.scheduleAttendees = attendees;
    }
    const info = await roomState.getRoomInfo({ roomID });
    if (!currentRoomID || roomID === currentRoomID()) {
      if (currentRoomID && withAttendees) detail.scheduleAttendees = attendees;
      detail.password = info.password || '';
    }
  } catch (err) {
    console.error('[Schedule] Failed to load meeting detail:', err);
  }
  return detail;
}
export async function cancelScheduledRoom({ roomID }: { roomID: string }): Promise<boolean> {
  try {
    await useRoomStore().cancelScheduledRoom({ roomID });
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
  scheduledRoomList: Readonly<Ref<RoomInfo[]>>,
) {
  const { loginUserInfo } = useLoginStore();
  const hostName = computed(() => loginUserInfo.value?.nickname?.trim() || loginUserInfo.value?.userID || '');
  const isShareOpen = ref(false);
  const shareMode = ref<'invite' | 'detail'>('invite');
  const shareDetail = ref<ScheduleDetail>();
  const shareMeeting = computed(() => {
    const detail = shareDetail.value;
    if (!detail) return undefined;
    const room = scheduledRoomList.value.find(item => item.roomID === detail.roomID);
    return room && { ...room, ...detail };
  });
  const isCancelOpen = ref(false);
  const cancelMeeting = ref<RoomInfo>();
  const isCancelling = ref(false);
  async function openShare(meeting: RoomInfo, mode: 'invite' | 'detail') {
    shareDetail.value = await getScheduledRoomDetail(meeting.roomID, mode === 'detail');
    shareMode.value = mode;
    isShareOpen.value = true;
  }
  async function editScheduledRoom(meeting: RoomInfo) {
    const detail = await getScheduledRoomDetail(meeting.roomID);
    const room = scheduledRoomList.value.find(room => room.roomID === meeting.roomID);
    onEdit(room ? { ...room, ...detail } : meeting);
  }
  function openCancel(meeting: RoomInfo) {
    cancelMeeting.value = meeting;
    isCancelOpen.value = true;
  }
  async function confirmCancel() {
    if (!cancelMeeting.value || isCancelling.value) return;
    isCancelling.value = true;
    try {
      if (await cancelScheduledRoom({ roomID: cancelMeeting.value.roomID })) {
        isCancelOpen.value = false;
        cancelMeeting.value = undefined;
      }
    } finally {
      isCancelling.value = false;
    }
  }
  return {
    isShareOpen, shareMeeting, shareMode, hostName,
    isCancelOpen, isCancelling, openShare, editScheduledRoom, openCancel, confirmCancel,
  };
}
function useCopyFeedback(resetAfterMs: number) {
  const copiedFieldKey = ref('');
  let copyFeedbackTimer: ReturnType<typeof setTimeout> | undefined;
  onBeforeUnmount(() => clearTimeout(copyFeedbackTimer));
  function showCopyFeedback(fieldKey: string) {
    copiedFieldKey.value = fieldKey;
    clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = setTimeout(() => {
      copiedFieldKey.value = '';
    }, resetAfterMs);
  }
  return { copiedFieldKey, showCopyFeedback };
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
  props: { roomID: string },
  emit: { (event: 'back'): void; (event: 'cancelled', roomID: string): void },
) {
  const roomState = useRoomStore();
  const { loginUserInfo } = useLoginStore();
  const page = ref<'detail' | 'members'>('detail');
  const attendeeQuery = ref('');
  const { copiedFieldKey, showCopyFeedback } = useCopyFeedback(1800);
  const isCancelOpen = ref(false);
  const isCancelling = ref(false);
  const isClosedLocally = ref(false);
  const loadedMeeting = ref<ScheduleDetail>();
  const meeting = computed<RoomInfo | undefined>(() => {
    const room = roomState.scheduledRoomList.value.find(item => item.roomID === props.roomID);
    if (!room) return undefined;
    const detail = loadedMeeting.value;
    return {
      ...room,
      password: detail?.password ?? room.password,
      scheduleAttendees: detail?.scheduleAttendees ?? room.scheduleAttendees?.slice(),
    };
  });
  const currentUserId = computed(() => loginUserInfo.value?.userID ?? '');
  const isSelfHost = computed(() => !!currentUserId.value && meeting.value?.roomOwner?.userID === currentUserId.value);
  const host = computed(() => {
    const owner = meeting.value?.roomOwner;
    const userID = owner?.userID ?? '';
    const attendee = meeting.value?.scheduleAttendees?.find(user => user.userID === userID);
    const self = isSelfHost.value ? loginUserInfo.value : undefined;
    return {
      userID,
      userName: owner?.userName || self?.nickname || attendee?.userName || userID,
      avatarUrl: owner?.avatarURL || self?.avatarURL || attendee?.avatarURL || '',
    };
  });
  const scheduleAttendees = computed(() => getScheduleAttendees(meeting.value)
    .map(user => ({ ...user, isHost: user.userID === host.value.userID })));
  const filteredAttendees = computed(() => {
    const keyword = attendeeQuery.value.trim().toLowerCase();
    return keyword ? scheduleAttendees.value.filter(user => user.userName.toLowerCase().includes(keyword)) : scheduleAttendees.value;
  });
  const attendeeCountText = computed(() => t(
    scheduleAttendees.value.length > 3 ? 'Schedule.MembersMore' : 'Schedule.MembersCount',
    { count: scheduleAttendees.value.length },
  ));
  const canManage = computed(() => isSelfHost.value
    && meeting.value?.roomStatus === RoomStatus.Scheduled
    && (meeting.value.scheduledEndTime ?? 0) * 1000 > Date.now());
  const scheduledStartTimeMs = computed(() => (meeting.value?.scheduledStartTime ?? 0) * 1000);
  const startText = computed(() => `${formatScheduleDate(dateKey(new Date(scheduledStartTimeMs.value)))} ${formatTime(scheduledStartTimeMs.value)}`);
  const durationText = computed(() => {
    const start = meeting.value?.scheduledStartTime ?? 0;
    return durationLabel(Math.max(0, Math.round(((meeting.value?.scheduledEndTime ?? start) - start) / 60)));
  });
  const timezoneText = computed(() => timezoneLabel(localTimezone()));
  const timeFields = computed(() => [
    { label: t('Schedule.StartTime'), value: startText.value },
    { label: t('Schedule.Duration'), value: durationText.value },
    { label: t('Schedule.Timezone'), value: timezoneText.value },
  ]);
  const password = computed(() => meeting.value?.password?.trim() ?? '');
  const copyFields = computed(() => getScheduleCopyFields(props.roomID, password.value, t('Schedule.Password'))
    .map(field => ({ ...field, display: field.key === 'roomID' ? field.value.replace(/(\d{3})(?=\d)/g, '$1 ') : field.value })));
  async function copyField(key: string, value: string) {
    try {
      await copyTextToClipboard(value);
      showCopyFeedback(key);
    } catch {
      TUIToast.error(t('Schedule.CopyFailed'));
    }
  }
  async function copyInvite() {
    if (!meeting.value) return;
    const text = formatCopyFields([
      { label: t('Invitation.RoomName'), value: meeting.value.roomName },
      { label: t('Schedule.StartTime'), value: startText.value },
      ...copyFields.value,
    ]);
    try {
      await copyTextToClipboard(text);
      TUIToast.success(t('Schedule.InviteCopied'));
    } catch {
      TUIToast.error(t('Schedule.CopyFailed'));
    }
  }
  function openMembers() {
    attendeeQuery.value = '';
    page.value = 'members';
  }
  function handleMeetingCommand(command: string | number) {
    if (command === 'cancel') isCancelOpen.value = true;
  }
  async function confirmCancel() {
    if (isCancelling.value) return;
    isCancelling.value = true;
    isClosedLocally.value = true;
    try {
      if (await cancelScheduledRoom({ roomID: props.roomID })) {
        isCancelOpen.value = false;
        emit('cancelled', props.roomID);
      } else {
        isClosedLocally.value = false;
      }
    } finally {
      isCancelling.value = false;
    }
  }
  watch(meeting, (next, previous) => {
    if (!previous || next || isClosedLocally.value) return;
    TUIToast.info(t('Schedule.NotFound'));
    emit('back');
  });
  watch(() => props.roomID, async (roomID) => {
    loadedMeeting.value = undefined;
    page.value = 'detail';
    attendeeQuery.value = '';
    copiedFieldKey.value = '';
    if (!roomID) return;
    const detail = await getScheduledRoomDetail(roomID, true, () => props.roomID);
    if (props.roomID === roomID) loadedMeeting.value = detail;
  }, { immediate: true });
  return {
    page, attendeeQuery, copiedFieldKey, isCancelOpen, isCancelling, meeting, host,
    scheduleAttendees, filteredAttendees, attendeeCountText, canManage, timeFields,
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
  const { copiedFieldKey, showCopyFeedback } = useCopyFeedback(1600);
  const mode = computed(() => props.mode ?? 'invite');
  const timeText = computed(() => formatScheduleRange(
    props.meeting?.scheduledStartTime ?? 0, props.meeting?.scheduledEndTime ?? 0,
  ));
  const copyFields = computed(() => (props.meeting
    ? getScheduleCopyFields(props.meeting.roomID, props.meeting.password || '', t('Invitation.Password'))
    : []));
  const title = computed(() => {
    if (mode.value === 'detail') {
      return t('Schedule.ShareTitleDetail');
    }
    if (mode.value === 'success') {
      return t('Schedule.ShareTitleSuccess');
    }
    const host = props.hostName?.trim();
    return host
      ? t('Schedule.ShareTitleInvite', { name: host })
      : t('Schedule.ShareTitleInvitePlain');
  });
  const attendeeNames = computed(() => getScheduleAttendees(props.meeting).map(user => user.userName));
  const attendeeNamesText = computed(() => attendeeNames.value.join(t('Schedule.NameSep')));
  const attendeeCountText = computed(() =>
    t('Schedule.AttendeeCount', { count: attendeeNames.value.length }),
  );
  const attendeeNamesTitle = computed(() => (
    attendeeNamesText.value ? `${attendeeCountText.value}：${attendeeNamesText.value}` : ''
  ));
  watch(
    () => props.open,
    (open) => {
      if (!open) {
        copiedFieldKey.value = '';
      }
    },
  );
  async function copyField(kind: string, value: string) {
    if (!value) {
      return;
    }
    try {
      await copyTextToClipboard(value);
      showCopyFeedback(kind);
    } catch {
      copiedFieldKey.value = '';
      TUIToast.error(t('Schedule.CopyFailed'));
    }
  }
  const detailFields = computed(() => [
    { label: t('Invitation.RoomName'), value: props.meeting?.roomName ?? '' },
    { label: t('Invitation.Time'), value: timeText.value },
  ]);
  function copyAll() {
    if (!props.meeting) return;
    void copyField('all', formatCopyFields([...detailFields.value, ...copyFields.value]));
  }
  return {
    copiedFieldKey, mode, title, detailFields, copyFields, attendeeNamesText, attendeeCountText, attendeeNamesTitle, copyField, copyAll,
  };
}
