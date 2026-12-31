import { computed, onMounted, ref } from 'vue';
import { useLoginStore } from 'tuikit-atomicx-vue3/room';
import { TUIToast, t } from '../../base';
import { useResolvedContacts, useUserIdLookup } from '../Participants/contactData';
import type { ContactLoader, PickedContact } from '../Participants/contactData';
import { attendeeChipLabel, attendeeSearchHits, uniqueParticipantIds } from './SchedulePanel/scheduleForm';
import type { AttendeeHit } from './SchedulePanel/scheduleForm';

export function useScheduleAttendees(
  props: { modelValue: string[]; knownNames: Record<string, string>; loadContactList?: ContactLoader },
  emit: (event: 'update:modelValue', userIds: string[]) => void,
) {
  const searchKeyword = ref('');
  const isAttendeeMenuOpen = ref(false);
  const isContactsOpen = ref(false);
  const attendeeNames = ref(new Map<string, string>());
  const { loginUserInfo } = useLoginStore();
  const excludeIds = computed(() => loginUserInfo.value?.userID ? [loginUserInfo.value.userID] : []);
  const { contacts, refreshContacts } = useResolvedContacts([], excludeIds, props.loadContactList);
  const contactsById = computed(() => new Map(contacts.value.map(contact => [contact.userID, contact])));
  const attendeeHits = ref<AttendeeHit[]>([]);
  const typedUserId = computed(() => searchKeyword.value.trim());
  const isTypedUserIdTaken = computed(() => props.modelValue.includes(typedUserId.value)
    || contactsById.value.has(typedUserId.value));
  const userIdLookupStatus = useUserIdLookup(() => (isTypedUserIdTaken.value ? '' : typedUserId.value));
  const canAddTypedUserId = computed(() => userIdLookupStatus.value === 'found');
  const isUserIdChecking = computed(() => userIdLookupStatus.value === 'checking');
  const attendeeEmptyText = computed(() => {
    if (userIdLookupStatus.value === 'invalid') {
      return t('UserPicker.UserIDInvalid');
    }
    if (userIdLookupStatus.value === 'checking') {
      return t('Schedule.AttendeeSearch');
    }
    return t('Schedule.AttendeeEmpty');
  });
  const scheduleAttendees = computed(() => props.modelValue.map(userID => ({
    userID,
    avatarUrl: contactsById.value.get(userID)?.avatarUrl ?? '',
    displayName: attendeeChipLabel(userID, [
      attendeeNames.value.get(userID) ?? '',
      props.knownNames[userID] ?? '',
      contactsById.value.get(userID)?.userName ?? '',
    ]),
  })));
  onMounted(() => {
    void refreshContacts();
  });
  function searchAttendees() {
    isAttendeeMenuOpen.value = !!searchKeyword.value.trim();
    attendeeHits.value = attendeeSearchHits(searchKeyword.value, props.modelValue, contacts.value);
  }
  function openContacts() {
    isAttendeeMenuOpen.value = false;
    isContactsOpen.value = true;
  }
  function applyContacts(users: PickedContact[]) {
    const userIds = uniqueParticipantIds(users.map(user => user.userID));
    attendeeNames.value = new Map(users.map(user => [user.userID, user.userName.trim() || user.userID]));
    emit('update:modelValue', userIds);
    isContactsOpen.value = false;
  }
  function removeAttendee(userID: string) {
    attendeeNames.value.delete(userID);
    emit('update:modelValue', props.modelValue.filter(selectedId => selectedId !== userID));
  }
  function commitAttendee(userID?: string) {
    if (userID && !props.modelValue.includes(userID)) {
      emit('update:modelValue', [...props.modelValue, userID]);
    }
    searchKeyword.value = '';
    isAttendeeMenuOpen.value = false;
    attendeeHits.value = [];
  }
  function pickAttendee(userID: string) {
    const attendee = attendeeHits.value.find(user => user.userID === userID);
    if (attendee) {
      attendeeNames.value.set(userID, attendee.displayName.trim() || userID);
    }
    commitAttendee(userID);
  }
  function addTypedUserId() {
    if (!canAddTypedUserId.value) {
      return;
    }
    const userID = typedUserId.value;
    commitAttendee(userID);
    TUIToast.success(t('UserPicker.UserIDAdded', { name: userID }));
  }
  function resolveContactId() {
    const userID = searchKeyword.value.trim();
    if (!userID) {
      return undefined;
    }
    if (contactsById.value.has(userID)) {
      return userID;
    }
    return attendeeHits.value.length === 1 ? attendeeHits.value[0].userID : undefined;
  }
  function addAttendee() {
    if (canAddTypedUserId.value) {
      addTypedUserId();
      return;
    }
    const userID = resolveContactId();
    if (userID || !searchKeyword.value.trim()) {
      commitAttendee(userID);
    } else {
      isAttendeeMenuOpen.value = true;
      attendeeHits.value = [];
    }
  }
  function flushInput() {
    commitAttendee(resolveContactId());
  }
  return {
    searchKeyword, isAttendeeMenuOpen, attendeeHits, isContactsOpen, scheduleAttendees,
    typedUserId, canAddTypedUserId, isUserIdChecking, attendeeEmptyText, addTypedUserId,
    searchAttendees, openContacts, applyContacts, pickAttendee, removeAttendee, addAttendee, flushInput,
  };
}
