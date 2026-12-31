import { useLoginStore, useRoomStore } from 'tuikit-atomicx-react/room';
import { IconChat, TUIBadge } from '../../../base';
import { useI18n } from '../../../base/i18n';
import ToolbarButtonMobile from '../../../layouts/ToolbarButtonMobile/ToolbarButtonMobile';
import { useChatChannel } from '../useChatChannel';
import './ChatButtonMobile.scss';

export interface ChatButtonMobileProps {
  active?: boolean;
  isChatActive?: boolean;
  onClick?: () => void;
}

export function ChatButtonMobile(props: ChatButtonMobileProps) {
  const {
    active = false,
    isChatActive: isChatActiveProp = undefined,
    onClick,
  } = props;

  const { t } = useI18n();
  const { currentRoom } = useRoomStore();
  const { loginUserInfo } = useLoginStore();
  const isChatActive = isChatActiveProp ?? active;
  const channel = currentRoom?.roomID && loginUserInfo?.userID
    ? currentRoom.roomID
    : '';
  const unreadCount = useChatChannel({ channel, isActive: isChatActive });

  return (
    <div className="chat-button-mobile">
      <ToolbarButtonMobile
        label={t('Chat.Title')}
        active={active}
        pressed={active}
        onClick={() => onClick?.()}
      >
        <TUIBadge value={unreadCount} hidden={!unreadCount}>
          <IconChat size={20} />
        </TUIBadge>
      </ToolbarButtonMobile>
    </div>
  );
}

export default ChatButtonMobile;
