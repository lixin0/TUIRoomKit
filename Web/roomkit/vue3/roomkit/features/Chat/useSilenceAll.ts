import { computed } from 'vue';
import { useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-vue3/room';
import { SILENCE_ALL_EVENT_ID, sendNotice } from './customMessage';
import { selfDisplayName } from './memberNotice';

export function useSilenceAll() {
  const { currentRoom } = useRoomStore();
  const { disableAllMessages } = useRoomParticipantStore();
  const silenceAll = computed(() => !!currentRoom.value?.isAllMessageDisabled);

  async function toggleSilenceAll(): Promise<boolean> {
    const roomID = currentRoom.value?.roomID;
    if (!roomID) return false;
    const next = !silenceAll.value;
    try {
      await disableAllMessages({ disable: next });
    } catch (error) {
      console.error('[RoomKit.silenceAll] update failed:', error);
      return false;
    }
    if (currentRoom.value?.roomID !== roomID) return false;
    void sendNotice(SILENCE_ALL_EVENT_ID, roomID, next ? 'chat-disabled' : 'chat-allowed', {
      actor: selfDisplayName(),
    }).catch(error => console.error('[RoomKit.silenceAll] notice failed:', error));
    return true;
  }

  return { silenceAll, toggleSilenceAll };
}
