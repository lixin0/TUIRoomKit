<template>
  <div
    class="transcript-toolbar"
    :class="{ 'transcript-toolbar-mobile': mobile }"
  >
    <div class="transcript-toolbar-bar">
      <div class="transcript-toolbar-status" :class="{ 'is-running': asrOn }">
        <span class="transcript-toolbar-status-dot" />
        <span class="transcript-toolbar-status-label">{{ statusLabel }}</span>
      </div>

      <div class="transcript-toolbar-actions">
        <TUITooltip
          :content="t('AITools.Search')"
          placement="bottom"
          :disabled="mobile"
        >
          <button
            class="transcript-toolbar-action"
            type="button"
            :class="{ 'is-on': searchOpen }"
            @mousedown.prevent
            @click="toggleSearch"
          >
            <IconSearch :size="16" />
          </button>
        </TUITooltip>

        <TUITooltip
          :content="t(keyword.trim() ? 'AITools.CopySearchResult' : 'AITools.CopyTranscript')"
          placement="bottom"
          :disabled="mobile || !hasMessages"
        >
          <button
            class="transcript-toolbar-action"
            type="button"
            :disabled="!hasMessages"
            @click="emit('copy')"
          >
            <IconCopy :size="16" />
          </button>
        </TUITooltip>

        <TUIPopover
          v-if="$slots.settings"
          :open="settingsPressed"
          placement="bottom-end"
          :padded="false"
          @update:open="open => (open ? emit('settings') : emit('close-settings'))"
        >
          <TUITooltip
            :content="t('AITools.Settings')"
            placement="bottom"
            :disabled="mobile || settingsPressed"
          >
            <button
              class="transcript-toolbar-action"
              type="button"
              :class="{ 'is-on': settingsPressed }"
              @click.stop="emit('settings')"
            >
              <IconSettings :size="16" />
            </button>
          </TUITooltip>
          <template #content>
            <slot name="settings" />
          </template>
        </TUIPopover>
        <button
          v-else
          class="transcript-toolbar-action"
          type="button"
          @click="emit('settings')"
        >
          <IconSettings :size="16" />
        </button>
      </div>
    </div>

    <div v-if="searchOpen" class="transcript-toolbar-search-row">
      <TUIInput
        v-model="keyword"
        class="transcript-toolbar-search"
        size="sm"
        auto-focus
        clearable
        :placeholder="t('AITools.SearchPlaceholder')"
        @keydown.esc="closeSearch"
        @blur="handleSearchBlur"
      >
        <template #prefix>
          <IconSearch :size="14" />
        </template>
      </TUIInput>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  IconCopy,
  IconSearch,
  IconSettings,
  TUIInput,
  TUIPopover,
  TUITooltip,
  t,
} from '../../../base';
import { useASRState, useRoomAITranscriberState } from '../useASRState';

defineProps<{
  mobile?: boolean;
  settingsPressed?: boolean;
}>();

const keyword = defineModel<string>('keyword', { required: true });

const emit = defineEmits<{
  'clear-search': [];
  'copy': [];
  'settings': [];
  'close-settings': [];
}>();

const { asrOn, asrStarted } = useASRState();
const { realtimeMessageList } = useRoomAITranscriberState();

const searchOpen = ref(false);

const hasMessages = computed(() => realtimeMessageList.value.some(message => Boolean(message.sourceText)));

const statusLabel = computed(() => {
  if (asrOn.value) {
    return t('AITools.Transcribing');
  }
  return t(asrStarted.value ? 'AITools.TranscriptionStopped' : 'AITools.TranscriptionNotStarted');
});

function closeSearch() {
  searchOpen.value = false;
  emit('clear-search');
}

function toggleSearch() {
  if (searchOpen.value) {
    closeSearch();
  } else {
    searchOpen.value = true;
  }
}

function handleSearchBlur() {
  if (!keyword.value.trim()) {
    searchOpen.value = false;
  }
}
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as *;

.transcript-toolbar {
  display: flex;
  flex: none;
  flex-direction: column;
  background: var(--rk-bg-surface);
}

.transcript-toolbar-mobile {
  background: transparent;
}

.transcript-toolbar-bar {
  box-sizing: border-box;
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  min-height: 46px;
  padding-inline: 16px 10px;
}

.transcript-toolbar-mobile .transcript-toolbar-bar {
  min-height: 44px;
  padding-inline-end: 8px;
}

.transcript-toolbar-status {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--rk-text-secondary);
}

.transcript-toolbar-status-dot {
  flex: none;
  width: 6px;
  height: 6px;
  background: var(--rk-text-tertiary);
  border-radius: 50%;
}

.transcript-toolbar-status.is-running .transcript-toolbar-status-dot {
  background: var(--rk-danger);
}

.transcript-toolbar-status-label {
  @include ellipsis;
}

.transcript-toolbar-actions {
  display: inline-flex;
  flex: none;
  gap: 4px;
  align-items: center;
  margin-inline-start: auto;
}

.transcript-toolbar-mobile .transcript-toolbar-actions {
  gap: 0;
}

.transcript-toolbar-action {
  @include icon-button(30px);

  color: var(--rk-text-secondary);
  border-radius: 8px;
}

.transcript-toolbar-action:disabled {
  pointer-events: none;
  opacity: var(--rk-disabled-opacity);
}

.transcript-toolbar-mobile .transcript-toolbar-action {
  width: 32px;
  height: 32px;
}

.transcript-toolbar-mobile .transcript-toolbar-action:active {
  background: var(--rk-bg-hover);
}

.transcript-toolbar:not(.transcript-toolbar-mobile) .transcript-toolbar-action:hover {
  color: var(--rk-text-primary);
  background: var(--rk-bg-hover);
}

.transcript-toolbar-action.is-on {
  color: var(--rk-brand);
  background: var(--rk-brand-soft);
}

.transcript-toolbar-mobile .transcript-toolbar-action.is-on {
  background: transparent;
}

.transcript-toolbar-search-row {
  padding: 0 16px 8px;
}

.transcript-toolbar-search {
  height: 32px;
  min-height: 0;
  font-size: var(--rk-fs-sm);
  border-radius: var(--rk-radius-pill);
}

@media (prefers-reduced-motion: no-preference) {
  .transcript-toolbar-status.is-running .transcript-toolbar-status-dot {
    animation: transcript-toolbar-status-pulse 2.8s ease-in-out infinite;
  }
}

@keyframes transcript-toolbar-status-pulse {
  50% {
    opacity: 0.68;
  }
}
</style>
