<template>
  <div class="chat-button">
    <ToolbarButtonPC
      :label="t('Chat.Title')"
      :icon="IconChat"
      :active="active"
      @click="$emit('click')"
    >
      <template #icon>
        <TUIBadge :value="unreadCount" :hidden="!unreadCount">
          <IconChat :size="22" />
        </TUIBadge>
      </template>
    </ToolbarButtonPC>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useLoginStore, useRoomStore } from 'tuikit-atomicx-vue3/room';
import { IconChat, TUIBadge, t } from '../../../base';
import ToolbarButtonPC from '../../../layouts/ToolbarButtonPC/ToolbarButtonPC.vue';
import { useChatChannel } from '../useChatChannel';

const props = withDefaults(defineProps<{
  active?: boolean;
  isChatActive?: boolean;
}>(), {
  active: false,
  isChatActive: undefined,
});

defineEmits<{ click: [] }>();

const { currentRoom } = useRoomStore();
const { loginUserInfo } = useLoginStore();
const isChatActive = computed(() => props.isChatActive ?? props.active);
const channel = computed(() => (
  currentRoom.value?.roomID && loginUserInfo.value?.userID
    ? currentRoom.value.roomID
    : ''
));

const unreadCount = useChatChannel({ channel, isActive: isChatActive });
</script>

<style scoped lang="scss">
.chat-button {
  display: inline-flex;
}
</style>
