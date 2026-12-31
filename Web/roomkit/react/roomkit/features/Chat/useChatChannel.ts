import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LoginStatus,
  MessageStatus,
  MessageType,
  useConversationListStore,
  useLoginStore,
  useMessageInputStore,
  useMessageListStore,
  useRoomStore,
} from 'tuikit-atomicx-react/room';
import type {
  MessageEvent,
  MessageInfo,
  SendMessageInputOption,
  SendMessagePayload,
} from 'tuikit-atomicx-react/room';
import { clearSenderNameCache } from './useSenderInfo';

function groupConversationID(roomID: string): string {
  return `GROUP${roomID}`;
}

type SendRoomMessageFn = (
  payload: SendMessagePayload,
  options?: SendMessageInputOption,
) => Promise<MessageInfo>;

interface RegisteredChannel {
  sendMessage: SendRoomMessageFn;
  users: number;
}

const channels = new Map<string, RegisteredChannel>();

export function useChatContext(channelID?: string) {
  const { currentRoom } = useRoomStore();
  const { loginStatus } = useLoginStore();
  const roomID = currentRoom?.roomID;
  const isActiveConversation = Boolean(
    roomID
    && loginStatus === LoginStatus.LOGINED
    && (channelID === undefined || channelID === roomID),
  );
  const activeConversationID = isActiveConversation && roomID
    ? groupConversationID(roomID)
    : '';

  const list = useMessageListStore(activeConversationID);
  const input = useMessageInputStore(activeConversationID);
  const conversations = useConversationListStore();

  const latestRef = useRef({
    activeConversationID,
    list,
    input,
    conversations,
  });
  latestRef.current = {
    activeConversationID,
    list,
    input,
    conversations,
  };

  useEffect(() => {
    if (!activeConversationID) {
      return undefined;
    }
    let shared = channels.get(activeConversationID);
    if (!shared) {
      shared = { sendMessage: input.sendMessage, users: 0 };
      channels.set(activeConversationID, shared);
      void conversations.clearConversationUnreadCount(activeConversationID).catch(() => {});
    } else {
      shared.sendMessage = input.sendMessage;
    }
    shared.users += 1;
    return () => {
      if (!shared) return;
      shared.users -= 1;
      if (shared.users <= 0 && channels.get(activeConversationID) === shared) {
        channels.delete(activeConversationID);
      }
    };
  }, [activeConversationID, input.sendMessage, conversations.clearConversationUnreadCount]);

  const sendMessage = useCallback(
    async (payload: SendMessagePayload, options?: SendMessageInputOption) => {
      if (!latestRef.current.activeConversationID) {
        throw new Error('No active chat conversation');
      }
      return latestRef.current.input.sendMessage(payload, options);
    },
    [],
  );

  const loadMessages = useCallback(async () => {
    if (!latestRef.current.activeConversationID) {
      throw new Error('No active chat conversation');
    }
    return latestRef.current.list.loadMessages();
  }, []);

  const loadOlderMessages = useCallback(async () => {
    if (!latestRef.current.activeConversationID) {
      throw new Error('No active chat conversation');
    }
    return latestRef.current.list.loadOlderMessages();
  }, []);

  const clearConversationUnreadCount = useCallback(async (id?: string) => {
    const targetId = id ?? latestRef.current.activeConversationID;
    if (!targetId) {
      throw new Error('No active chat conversation');
    }
    return latestRef.current.conversations.clearConversationUnreadCount(targetId);
  }, []);

  const messageListOnEvent = useCallback((callback: (event: MessageEvent) => void) => {
    if (!latestRef.current.activeConversationID) {
      return () => {};
    }
    return latestRef.current.list.onEvent(callback);
  }, []);

  return {
    activeConversationID,
    messageList: (activeConversationID ? list.messageList : []) as readonly MessageInfo[],
    hasOlderMessages: activeConversationID ? list.hasOlderMessages : false,
    sendMessage,
    loadMessages,
    loadOlderMessages,
    clearConversationUnreadCount,
    messageListOnEvent,
  };
}

export async function sendRoomMessage(
  roomID: string,
  payload: SendMessagePayload,
  options?: SendMessageInputOption,
): Promise<MessageInfo> {
  const id = groupConversationID(roomID);
  const channel = channels.get(id);
  if (!channel) {
    throw new Error('No active chat conversation');
  }
  return channel.sendMessage(payload, options);
}

export interface ChatChannelOptions {
  channel: string;
  isActive?: boolean;
}

export function useChatChannel(options: ChatChannelOptions): number {
  const { channel, isActive = false } = options;
  const [unreadCount, setUnreadCount] = useState(0);
  const { activeConversationID, messageListOnEvent } = useChatContext(channel);
  const unreadCountRef = useRef(0);
  const latestRef = useRef({ isActive });
  latestRef.current = { isActive };

  useEffect(() => {
    unreadCountRef.current = 0;
    setUnreadCount(0);
    clearSenderNameCache();
    if (!activeConversationID) {
      return undefined;
    }
    return messageListOnEvent((event) => {
      if (event.type !== 'onReceiveNewMessage') {
        return;
      }
      if (event.message.isSentBySelf || latestRef.current.isActive) {
        return;
      }
      if (event.message.messageType === MessageType.Tips || event.message.messageType === MessageType.Custom) {
        return;
      }
      if (event.message.status === MessageStatus.Recalled || event.message.status === MessageStatus.Deleted) {
        return;
      }
      unreadCountRef.current += 1;
      setUnreadCount(unreadCountRef.current);
    });
  }, [activeConversationID, messageListOnEvent]);

  const isActiveFirstRunRef = useRef(true);
  useEffect(() => {
    if (isActiveFirstRunRef.current) {
      isActiveFirstRunRef.current = false;
      return;
    }
    if (isActive) {
      unreadCountRef.current = 0;
      setUnreadCount(0);
    }
  }, [isActive]);

  return unreadCount;
}
