import type { MessageInfo } from 'tuikit-atomicx-react/room';
import { useLoginStore, useRoomParticipantStore } from 'tuikit-atomicx-react/room';

type SenderFrom = {
  userID?: string;
  nameCard?: string;
  nickname?: string;
  friendRemark?: string;
};

type SenderProfile = {
  name: string;
  avatarUrl: string;
};

const nameCache = new Map<string, string>();

export function clearSenderNameCache() {
  nameCache.clear();
}

export function useSenderProfile() {
  const { participantList } = useRoomParticipantStore();
  const { loginUserInfo } = useLoginStore();

  return (message: MessageInfo): SenderProfile => {
    const from = message.from as SenderFrom | undefined;
    const userID = from?.userID || '';
    const participant = participantList.find(item => item.userID === userID);
    const liveName = (
      participant?.nameCard
      || participant?.userName
      || from?.nameCard
      || from?.nickname
      || from?.friendRemark
      || ''
    ).trim();

    let name = nameCache.get(userID) || liveName || userID;
    if (liveName && liveName !== userID) {
      nameCache.set(userID, liveName);
      name = liveName;
    }

    const selfAvatar = message.isSentBySelf
      ? loginUserInfo?.avatarURL
      : '';
    const avatarUrl = (participant?.avatarURL || selfAvatar || '').trim();

    return { name, avatarUrl };
  };
}
