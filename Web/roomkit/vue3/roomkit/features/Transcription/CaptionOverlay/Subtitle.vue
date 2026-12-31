<template>
  <div
    v-show="isPanelVisible"
    class="cap-panel"
    :class="{
      'cap-panel-mobile': isMobile,
      'cap-panel-hint': isPlaceholderVisible,
      'cap-panel-empty': isEmptyPinned,
    }"
    :style="captionCssVars"
  >
    <div v-if="isPlaceholderVisible" class="cap-placeholder">
      {{ t('ASRTools.SubtitlePlaceholder') }}
    </div>
    <TransitionGroup
      v-else-if="displayMessages.length > 0"
      name="cap-row"
      tag="div"
      class="cap-row-group"
    >
      <div
        v-for="item in displayMessages"
        :key="item.speakerUserId"
        class="cap-row-shell"
      >
        <div class="cap-row">
          <TUIAvatar
            class="cap-avatar"
            :src="item.avatarUrl"
            :alt="item.speakerName"
            :size="isMobile ? 16 : 20"
          />
          <div class="cap-body">
            <div class="cap-speaker-row">
              <span class="cap-speaker" :title="item.speakerName">
                {{ item.speakerName }}
              </span>
              <TypingDots v-if="!item.isCompleted" class="cap-live" />
            </div>
            <div class="cap-line cap-line-primary">
              <span class="cap-line-inner">
                <CaptionStreamText
                  :text="item.source"
                  :is-completed="item.isCompleted"
                  show-caret
                />
              </span>
            </div>
            <div
              class="cap-trans"
              :class="{ 'is-open': captionMode === 'bilingual' && Boolean(item.translation) }"
            >
              <div class="cap-trans-clip">
                <div class="cap-line cap-line-secondary">
                  <span class="cap-line-inner">
                    <CaptionStreamText
                      :text="item.translation"
                      :is-completed="item.isCompleted"
                    />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>

<script lang="ts" setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { AITranscriberStoreEvent } from 'tuikit-atomicx-vue3/room';
import type { ReceiveTranscriberMessage, TranscriberMessage } from 'tuikit-atomicx-vue3/room';
import { TUIAvatar, t } from '../../../base';
import {
  CAPTION_FONT_SIZE_PC,
  DEFAULT_CAPTION_FONT_SIZE,
  MAX_CAPTION_BUFFER_CHARS,
  MAX_CONCURRENT_SPEAKERS,
  SPEAKER_ROW_TRANSITION_MS,
  SUBTITLE_CLEAR_DELAY_MS,
} from '../constants';
import type { CaptionDisplayMode, CaptionFontSize } from '../constants';
import { getDisplayAvatar, getDisplayName, getRecordLines, joinCaptionText } from '../display';
import { useRoomAITranscriberState } from '../useASRState';
import { useSubtitleViewState } from '../useSubtitleViewState';
import CaptionStreamText from './CaptionStreamText.vue';
import TypingDots from './TypingDots.vue';

const SECONDARY_SIZE_RATIO = 0.85;
const MIN_SECONDARY_FONT_SIZE = 12;

interface SpeakerCaption {
  speakerUserId: string;
  messages: TranscriberMessage[];
  slot: number;
}

const props = withDefaults(defineProps<{
  captionMode?: CaptionDisplayMode;
  fontSize?: CaptionFontSize;
  pinned?: boolean;
  variant?: 'pc' | 'mobile';
}>(), {
  captionMode: 'bilingual',
  fontSize: DEFAULT_CAPTION_FONT_SIZE,
  pinned: false,
  variant: 'pc',
});

const { subscribeEvent, unsubscribeEvent } = useRoomAITranscriberState();
const { enableHintVisible, hasCaptionMessages } = useSubtitleViewState();

const isMobile = computed(() => props.variant === 'mobile');
const speakerCaptions = ref<Record<string, SpeakerCaption>>({});
const subtitleTimeout = new Map<string, ReturnType<typeof setTimeout>>();
let nextSpeakerSlot = 0;

const captionCssVars = computed(() => {
  const primarySize = CAPTION_FONT_SIZE_PC[props.fontSize];
  const secondarySize = Math.max(MIN_SECONDARY_FONT_SIZE, Math.round(primarySize * SECONDARY_SIZE_RATIO));
  return {
    '--cap-primary-size': `${primarySize}px`,
    '--cap-primary-line': `${Math.round(primarySize * (isMobile.value ? 1.45 : 1.5))}px`,
    '--cap-secondary-size': `${secondarySize}px`,
    '--cap-secondary-line': `${Math.round(secondarySize * (isMobile.value ? 1.4 : 1.45))}px`,
    '--cap-row-duration': `${SPEAKER_ROW_TRANSITION_MS}ms`,
  };
});

const clearSubtitleTimeouts = () => {
  subtitleTimeout.forEach(timeout => clearTimeout(timeout));
  subtitleTimeout.clear();
};

const resetSubtitleTimeout = (speakerUserId: string, message: TranscriberMessage) => {
  const existingTimer = subtitleTimeout.get(speakerUserId);
  if (existingTimer) {
    clearTimeout(existingTimer);
  }
  if (props.pinned) {
    return;
  }
  subtitleTimeout.set(speakerUserId, setTimeout(() => {
    const current = speakerCaptions.value[speakerUserId];
    const lastMessage = current?.messages[current.messages.length - 1];
    if (
      lastMessage?.segmentId === message.segmentId
      && lastMessage?.timestamp === message.timestamp
    ) {
      const nextCaptions = { ...speakerCaptions.value };
      delete nextCaptions[speakerUserId];
      speakerCaptions.value = nextCaptions;
    }
    subtitleTimeout.delete(speakerUserId);
  }, SUBTITLE_CLEAR_DELAY_MS));
};

const onTranscriberMessage = ({ message }: ReceiveTranscriberMessage) => {
  const { speakerUserId } = message;
  const current = speakerCaptions.value[speakerUserId];
  const messages = current ? current.messages.slice() : [];
  const existingIndex = messages.findIndex(item => item.segmentId === message.segmentId);
  if (existingIndex >= 0) {
    messages[existingIndex] = message;
  } else {
    messages.push(message);
  }
  while (
    messages.length > 1
    && Array.from(messages.reduce((text, item) => joinCaptionText(text, item.sourceText), '')).length > MAX_CAPTION_BUFFER_CHARS
  ) {
    messages.shift();
  }

  speakerCaptions.value = {
    ...speakerCaptions.value,
    [speakerUserId]: {
      speakerUserId,
      messages,
      slot: current?.slot ?? nextSpeakerSlot++,
    },
  };
  resetSubtitleTimeout(speakerUserId, message);
};

const displayMessages = computed(() => Object.values(speakerCaptions.value)
  .map((speaker) => {
    const lastMessage = speaker.messages[speaker.messages.length - 1];
    const joined = speaker.messages.reduce((acc, message) => {
      const lines = getRecordLines(message, 'bilingual');
      return {
        source: joinCaptionText(acc.source, lines.source),
        translation: joinCaptionText(acc.translation, lines.translation),
      };
    }, { source: '', translation: '' });
    const translationOnly = props.captionMode === 'translation-only';
    return {
      speakerUserId: speaker.speakerUserId,
      slot: speaker.slot,
      timestamp: lastMessage?.timestamp ?? 0,
      speakerName: getDisplayName(speaker.speakerUserId),
      avatarUrl: getDisplayAvatar(speaker.speakerUserId),
      source: translationOnly ? (joined.translation || joined.source) : joined.source,
      translation: translationOnly ? '' : joined.translation,
      isCompleted: Boolean(lastMessage?.isCompleted),
    };
  })
  .filter(item => Boolean(item.source))
  .sort((a, b) => a.timestamp - b.timestamp)
  .slice(-MAX_CONCURRENT_SPEAKERS)
  .sort((a, b) => a.slot - b.slot));

const isPlaceholderVisible = computed(
  () => enableHintVisible.value && displayMessages.value.length === 0,
);
const isEmptyPinned = computed(
  () => props.pinned && displayMessages.value.length === 0 && !isPlaceholderVisible.value,
);
const isPanelVisible = computed(
  () => isPlaceholderVisible.value || displayMessages.value.length > 0 || props.pinned,
);

watch(displayMessages, (messages) => {
  hasCaptionMessages.value = messages.length > 0;
  if (messages.length > 0) {
    enableHintVisible.value = false;
  }
}, { immediate: true });

watch(() => props.pinned, (pinned) => {
  if (pinned) {
    clearSubtitleTimeouts();
    return;
  }
  Object.values(speakerCaptions.value).forEach((speaker) => {
    const lastMessage = speaker.messages[speaker.messages.length - 1];
    if (lastMessage) {
      resetSubtitleTimeout(speaker.speakerUserId, lastMessage);
    }
  });
});

onMounted(() => {
  subscribeEvent(AITranscriberStoreEvent.onReceiveTranscriberMessage, onTranscriberMessage);
});

onUnmounted(() => {
  unsubscribeEvent(AITranscriberStoreEvent.onReceiveTranscriberMessage, onTranscriberMessage);
  clearSubtitleTimeouts();
});
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as *;

.cap-panel {
  box-sizing: border-box;
  padding: 13px 14px 12px;
  color: #fff;
  background: rgba(16, 18, 24, 0.58);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 14px;

  --cap-action-reserve: 92px;
  --cap-row-gap: 9px;
}

.cap-panel-hint {
  padding: 16px;
}

.cap-panel-empty {
  min-height: calc(var(--cap-primary-line) + 32px);
}

.cap-placeholder {
  font-size: var(--cap-primary-size);
  line-height: var(--cap-primary-line);
  text-align: center;
}

.cap-row-group {
  display: flex;
  flex-direction: column;
  gap: var(--cap-row-gap);
}

.cap-row-shell {
  display: grid;
  grid-template-rows: 1fr;
  overflow: hidden;
}

.cap-row-enter-active,
.cap-row-leave-active,
.cap-row-move {
  transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
  transition-duration: var(--cap-row-duration);
}

.cap-row-enter-active,
.cap-row-leave-active {
  transition-property: grid-template-rows, opacity, transform, margin-bottom;
}

.cap-row-enter-from,
.cap-row-leave-to {
  grid-template-rows: 0fr;
  margin-bottom: calc(-1 * var(--cap-row-gap));
  opacity: 0;
  transform: translateY(4px);
}

.cap-row-move {
  transition-property: transform;
}

.cap-row {
  display: flex;
  gap: 7px;
  align-items: flex-start;
  min-width: 0;
  min-height: 0;
}

.cap-avatar {
  flex: none;
  margin-top: 1px;
}

.cap-body {
  flex: 1;
  min-width: 0;
}

.cap-speaker-row {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-bottom: 3px;
}

.cap-row-group > .cap-row-shell:first-child .cap-speaker-row {
  padding-right: var(--cap-action-reserve);
}

.cap-speaker {
  @include ellipsis;

  font-size: var(--rk-fs-sm);
  font-weight: 600;
  line-height: 18px;
  color: rgba(255, 255, 255, 0.92);
}

.cap-live {
  color: rgba(255, 255, 255, 0.5);
}

.cap-trans {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows var(--cap-row-duration) ease;
}

.cap-trans.is-open {
  grid-template-rows: 1fr;
}

.cap-trans-clip {
  min-height: 0;
  overflow: hidden;
}

.cap-line {
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}

.cap-line-inner {
  width: 100%;
  overflow-wrap: break-word;
  white-space: pre-wrap;
}

.cap-line-primary {
  max-height: var(--cap-primary-line);
  font-size: var(--cap-primary-size);
  line-height: var(--cap-primary-line);
}

.cap-line-secondary {
  max-height: var(--cap-secondary-line);
  margin-top: 3px;
  font-size: var(--cap-secondary-size);
  line-height: var(--cap-secondary-line);
  color: rgba(255, 255, 255, 0.62);
  opacity: 0;
  transition: opacity var(--cap-row-duration) ease;
}

.cap-trans.is-open .cap-line-secondary {
  opacity: 1;
}

.cap-panel-mobile {
  --cap-action-reserve: 28px;
  --cap-row-gap: 7px;

  padding: 10px 12px 11px;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);

  .cap-placeholder {
    padding-inline: var(--cap-action-reserve);
  }

  .cap-row {
    gap: 6px;
  }

  .cap-row-shell:nth-last-child(n + 3) {
    display: none;
  }

  .cap-speaker {
    font-weight: 500;
    line-height: 16px;
  }
}
</style>
