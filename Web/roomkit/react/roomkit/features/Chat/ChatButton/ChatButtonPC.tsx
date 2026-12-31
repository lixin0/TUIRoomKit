import type { CSSProperties } from 'react';
import { useLoginStore, useRoomStore } from 'tuikit-atomicx-react/room';
import { IconChat, TUIBadge } from '../../../base';
import { useI18n } from '../../../base/i18n';
import ToolbarButtonPC from '../../../layouts/ToolbarButtonPC/ToolbarButtonPC';
import { useChatChannel } from '../useChatChannel';
import './ChatButtonPC.scss';

export interface ChatButtonProps {
  active?: boolean;
  isChatActive?: boolean;
  onClick?: () => void;
  className?: string;
  style?: CSSProperties;
}

export function ChatButton(props: ChatButtonProps) {
  const {
    active = false,
    isChatActive: isChatActiveProp = undefined,
    onClick,
    className,
    style,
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
    <div
      className={['chat-button', className].filter(Boolean).join(' ')}
      style={style}
    >
      <ToolbarButtonPC
        label={t('Chat.Title')}
        icon={IconChat}
        active={active}
        onClick={() => onClick?.()}
        iconSlot={(
          <TUIBadge value={unreadCount} hidden={!unreadCount}>
            <IconChat size={22} />
          </TUIBadge>
        )}
      />
    </div>
  );
}

export default ChatButton;
