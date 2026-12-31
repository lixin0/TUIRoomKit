import { computed, toValue } from 'vue';
import type { MaybeRefOrGetter } from 'vue';
import { useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-vue3/room';
import { t } from '../../base';
import { useParticipantPermission } from '../Participants/participantData';

export function useChatInputDisabled(placeholder: MaybeRefOrGetter<string>) {
  const { localParticipant } = useRoomParticipantStore();
  const { currentRoom } = useRoomStore();
  const { isHostOrAdmin } = useParticipantPermission();
  const isAllSilenced = computed(() => !isHostOrAdmin.value && !!currentRoom.value?.isAllMessageDisabled);
  const inputDisabled = computed(() => (
    Boolean(localParticipant.value?.isMessageDisabled) || isAllSilenced.value
  ));
  const inputPlaceholder = computed(() => {
    if (isAllSilenced.value) return t('Education.Sync.ChatDisabled');
    if (inputDisabled.value) return t('RoomChat.disabled_placeholder');
    return toValue(placeholder);
  });

  return { inputDisabled, placeholder: inputPlaceholder };
}
