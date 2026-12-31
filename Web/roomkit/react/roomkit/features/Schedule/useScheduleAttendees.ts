import type { RoomKitContactListProvider } from '../../core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLoginStore } from 'tuikit-atomicx-react/room';
import { TUIToast } from '../../base';
import { t } from '../../i18n';
import { useResolvedContacts, useUserIdLookup } from '../Participants/contactData';
import type { PickedContact } from '../Participants/contactData';
import { attendeeChipLabel, attendeeSearchHits, uniqueParticipantIds } from './SchedulePanel/scheduleForm';
import type { AttendeeHit } from './SchedulePanel/scheduleForm';

const NO_OCCUPIED_IDS: string[] = [];
export function useScheduleAttendees(
  props: { contactList?: RoomKitContactListProvider; modelValue: string[]; knownNames: Record<string, string> },
  emit: (userIds: string[]) => void,
) {
  const [searchKeyword, setSearchKeywordState] = useState('');
  const [isAttendeeMenuOpen, setIsAttendeeMenuOpenState] = useState(false);
  const [isContactsOpen, setIsContactsOpen] = useState(false);
  const [attendeeHits, setAttendeeHitsState] = useState<AttendeeHit[]>([]);
  const [attendeeNames, setAttendeeNamesState] = useState(() => new Map<string, string>());
  const { loginUserInfo } = useLoginStore();
  const loginUserId = loginUserInfo?.userID;
  const excludeIds = useMemo(() => (loginUserId ? [loginUserId] : []), [loginUserId]);
  const { contacts, refreshContacts } = useResolvedContacts(NO_OCCUPIED_IDS, excludeIds, props.contactList);
  const contactsById = new Map(contacts.map(contact => [contact.userID, contact]));
  const searchKeywordRef = useRef(searchKeyword);
  const attendeeHitsRef = useRef(attendeeHits);
  const attendeeNamesRef = useRef(attendeeNames);
  const modelValueRef = useRef(props.modelValue);
  modelValueRef.current = props.modelValue;
  const typedUserId = searchKeyword.trim();
  const isTypedUserIdTaken = props.modelValue.includes(typedUserId) || contactsById.has(typedUserId);
  const userIdLookupStatus = useUserIdLookup(isTypedUserIdTaken ? '' : typedUserId);
  const canAddTypedUserId = userIdLookupStatus === 'found';
  const isUserIdChecking = userIdLookupStatus === 'checking';
  const attendeeEmptyText = (() => {
    if (userIdLookupStatus === 'invalid') {
      return t('UserPicker.UserIDInvalid');
    }
    if (userIdLookupStatus === 'checking') {
      return t('Schedule.AttendeeSearch');
    }
    return t('Schedule.AttendeeEmpty');
  })();
  function setSearchKeyword(value: string) {
    searchKeywordRef.current = value;
    setSearchKeywordState(value);
  }
  function setIsAttendeeMenuOpen(value: boolean) {
    setIsAttendeeMenuOpenState(value);
  }
  function setAttendeeHits(value: AttendeeHit[]) {
    attendeeHitsRef.current = value;
    setAttendeeHitsState(value);
  }
  function setAttendeeNames(value: Map<string, string>) {
    attendeeNamesRef.current = value;
    setAttendeeNamesState(value);
  }
  function emitModelValue(userIds: string[]) {
    modelValueRef.current = userIds;
    emit(userIds);
  }
  const scheduleAttendees = props.modelValue.map(userID => ({
    userID,
    avatarUrl: contactsById.get(userID)?.avatarUrl ?? '',
    displayName: attendeeChipLabel(userID, [
      attendeeNames.get(userID) ?? '',
      props.knownNames[userID] ?? '',
      contactsById.get(userID)?.userName ?? '',
    ]),
  }));
  const refreshContactsRef = useRef(refreshContacts);
  refreshContactsRef.current = refreshContacts;
  useEffect(() => {
    void refreshContactsRef.current();
  }, []);
  function searchAttendees(keyword = searchKeywordRef.current) {
    setIsAttendeeMenuOpen(!!keyword.trim());
    setAttendeeHits(attendeeSearchHits(keyword, modelValueRef.current, contacts));
  }
  function openContacts() {
    setIsAttendeeMenuOpen(false);
    setIsContactsOpen(true);
  }
  function applyContacts(users: PickedContact[]) {
    const userIds = uniqueParticipantIds(users.map(user => user.userID));
    setAttendeeNames(new Map(users.map(user => [user.userID, user.userName.trim() || user.userID])));
    emitModelValue(userIds);
    setIsContactsOpen(false);
  }
  function removeAttendee(userID: string) {
    const next = new Map(attendeeNamesRef.current);
    next.delete(userID);
    setAttendeeNames(next);
    emitModelValue(modelValueRef.current.filter(selectedId => selectedId !== userID));
  }
  function commitAttendee(userID?: string) {
    if (userID && !modelValueRef.current.includes(userID)) {
      emitModelValue([...modelValueRef.current, userID]);
    }
    setSearchKeyword('');
    setIsAttendeeMenuOpen(false);
    setAttendeeHits([]);
  }
  function pickAttendee(userID: string) {
    const attendee = attendeeHitsRef.current.find(user => user.userID === userID);
    if (attendee) {
      setAttendeeNames(new Map(attendeeNamesRef.current).set(userID, attendee.displayName.trim() || userID));
    }
    commitAttendee(userID);
  }
  function resolveContactId() {
    const userID = searchKeywordRef.current.trim();
    if (!userID) {
      return undefined;
    }
    if (contactsById.has(userID)) {
      return userID;
    }
    return attendeeHitsRef.current.length === 1 ? attendeeHitsRef.current[0].userID : undefined;
  }
  function addTypedUserId() {
    if (!canAddTypedUserId) {
      return;
    }
    const userID = typedUserId;
    commitAttendee(userID);
    TUIToast.success(t('UserPicker.UserIDAdded', { name: userID }));
  }
  function addAttendee() {
    if (canAddTypedUserId) {
      addTypedUserId();
      return;
    }
    const userID = resolveContactId();
    if (userID || !searchKeywordRef.current.trim()) {
      commitAttendee(userID);
    } else {
      setIsAttendeeMenuOpen(true);
      setAttendeeHits([]);
    }
  }
  function flushInput() {
    commitAttendee(resolveContactId());
  }
  return {
    searchKeyword, setSearchKeyword, isAttendeeMenuOpen, setIsAttendeeMenuOpen, attendeeHits,
    isContactsOpen, setIsContactsOpen, scheduleAttendees,
    typedUserId, canAddTypedUserId, isUserIdChecking, attendeeEmptyText, addTypedUserId,
    searchAttendees, openContacts, applyContacts, pickAttendee, removeAttendee, addAttendee, flushInput,
  };
}
