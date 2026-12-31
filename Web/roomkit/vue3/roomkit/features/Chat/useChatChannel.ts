import { computed, effectScope, ref, shallowRef, unref, watch } from 'vue';
import type { MaybeRef, Ref } from 'vue';
import {
  LoginStatus,
  MessageStatus,
  MessageType,
  useConversationListStore,
  useLoginStore,
  useMessageInputStore,
  useMessageListStore,
  useRoomStore,
} from 'tuikit-atomicx-vue3/room';
import type { MessageEvent, MessageInfo, SendMessageInputOption, SendMessagePayload } from 'tuikit-atomicx-vue3/room';

function groupConversationID(roomID: string): string {
  return `GROUP${roomID}`;
}

function createChannel(id: string) {
  const scope = effectScope(true);
  try {
    return scope.run(() => {
      const list = useMessageListStore(id);
      const input = useMessageInputStore(id);
      const conversations = useConversationListStore();
      void conversations.clearConversationUnreadCount(id).catch(() => {});
      return { id, list, input, conversations, scope, users: 0 };
    })!;
  } catch (error) {
    scope.stop();
    throw error;
  }
}

const channels = new Map<string, ReturnType<typeof createChannel>>();

export function useChatContext(channelID?: MaybeRef<string>) {
  const { currentRoom } = useRoomStore();
  const { loginStatus } = useLoginStore();
  const channel = shallowRef<ReturnType<typeof createChannel>>();
  const activeConversationID = computed(() => channel.value?.id ?? '');
  watch([() => currentRoom.value?.roomID, loginStatus, () => unref(channelID)], ([roomID, status, requestedRoomID], _, onCleanup) => {
    if (!roomID || status !== LoginStatus.LOGINED) return;
    if (requestedRoomID !== undefined && requestedRoomID !== roomID) return;
    const id = groupConversationID(roomID);
    let shared = channels.get(id);
    if (!shared) {
      shared = createChannel(id);
      channels.set(id, shared);
    }
    shared.users += 1;
    channel.value = shared;
    onCleanup(() => {
      channel.value = undefined;
      if (--shared.users === 0) {
        shared.scope.stop();
        channels.delete(id);
      }
    });
  }, { immediate: true, flush: 'sync' });
  const requireChannel = () => {
    if (!channel.value) throw new Error('No active chat conversation');
    return channel.value;
  };
  return {
    activeConversationID,
    messageList: computed(() => (channel.value?.list.messageList.value ?? []) as readonly MessageInfo[]),
    hasOlderMessages: computed(() => channel.value?.list.hasOlderMessages.value ?? false),
    sendMessage: async (payload: SendMessagePayload, options?: SendMessageInputOption) => requireChannel().input.sendMessage(payload, options),
    loadMessages: async () => requireChannel().list.loadMessages(),
    loadOlderMessages: async () => requireChannel().list.loadOlderMessages(),
    clearConversationUnreadCount: async (id?: string) => requireChannel().conversations.clearConversationUnreadCount(id ?? activeConversationID.value),
    messageListOnEvent: (callback: (event: MessageEvent) => void) => watch(channel, (value, _, onCleanup) => {
      if (value) onCleanup(value.list.onEvent(callback));
    }, { immediate: true, flush: 'sync' }),
  };
}

export async function sendRoomMessage(roomID: string, payload: SendMessagePayload, options?: SendMessageInputOption) {
  const id = groupConversationID(roomID);
  const channel = channels.get(id);
  if (channel) return channel.input.sendMessage(payload, options);
  const scope = effectScope(true);
  try {
    const input = scope.run(() => useMessageInputStore(id))!;
    return await input.sendMessage(payload, options);
  } finally {
    scope.stop();
  }
}

export interface ChatChannelOptions {
  channel: Ref<string>;
  isActive?: Ref<boolean>;
}

export function useChatChannel(options: ChatChannelOptions): Readonly<Ref<number>> {
  const unreadCount = ref(0);

  const { activeConversationID, messageListOnEvent } = useChatContext(options.channel);
  watch(activeConversationID, () => { unreadCount.value = 0; }, { flush: 'sync' });
  messageListOnEvent((event) => {
    if (event.type !== 'onReceiveNewMessage') {
      return;
    }
    if (event.message.isSentBySelf || options.isActive?.value) {
      return;
    }
    if (event.message.messageType === MessageType.Tips || event.message.messageType === MessageType.Custom) {
      return;
    }
    if (event.message.status === MessageStatus.Recalled || event.message.status === MessageStatus.Deleted) {
      return;
    }
    unreadCount.value += 1;
  });

  if (options.isActive) {
    watch(options.isActive, (isOpen) => {
      if (isOpen) {
        unreadCount.value = 0;
      }
    });
  }

  return unreadCount;
}
