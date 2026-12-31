import type { MessageInfo } from 'tuikit-atomicx-vue3/room';
import { useLoginStore, useRoomParticipantStore } from 'tuikit-atomicx-vue3/room';

type SenderInfo = {
  name: string;
  avatarUrl: string;
};

export function useSenderInfo() {
  const { participantList } = useRoomParticipantStore();
  const { loginUserInfo } = useLoginStore();

  return (message: MessageInfo): SenderInfo => {
    const { from } = message;
    const userID = from.userID || '';
    const participant = participantList.value.find(item => item.userID === userID);
    const name = (
      participant?.nameCard
      || participant?.userName
      || from.nameCard
      || from.nickname
      || from.friendRemark
      || ''
    ).trim() || userID;

    const selfAvatar = message.isSentBySelf
      ? (loginUserInfo.value as { avatarUrl?: string } | null)?.avatarUrl
      : '';
    const avatarUrl = (participant?.avatarURL || selfAvatar || '').trim();

    return { name, avatarUrl };
  };
}
