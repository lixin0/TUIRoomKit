<template>
  <RoomKitProvider class="conference-mobile-root">
    <div class="conference-mobile">
      <template v-if="!isEnteringRoom">
        <header ref="topbarRef" class="conference-mobile-topbar">
          <CurrentRoomInfoMobile :share-link="shareLink" :room-name="roomName">
            <template #meta>
              <LocalNetworkInfoMobile compact />
              <CloudRecordingStatusMobile :compact="statusCompact" />
              <SummaryStatusMobile
                v-if="widgetVisible.SummaryWidget !== false"
                :compact="statusCompact"
              />
              <TranscriptionStatusMobile
                v-if="widgetVisible.AIToolsWidget !== false"
                :compact="statusCompact"
              />
            </template>
          </CurrentRoomInfoMobile>
          <div v-if="widgetVisible.LeaveRoomWidget !== false" class="conference-mobile-leave">
            <TUIPopover
              :open="leaveMenuOpen"
              :disabled="!canEndRoom"
              placement="bottom-end"
              :offset="10"
              :padded="false"
              show-arrow
              @update:open="leaveMenuOpen = $event"
            >
              <TUIButton
                class="conference-mobile-leave-trigger"
                :class="{ 'is-open': leaveMenuOpen }"
                variant="danger"
                :aria-label="leaveMenuOpen ? t('Room.Cancel') : t('Room.Leave')"
                :aria-haspopup="canEndRoom ? 'menu' : undefined"
                :aria-expanded="canEndRoom ? leaveMenuOpen : undefined"
                @click="!canEndRoom && exit('leave')"
              >
                <template v-if="leaveMenuOpen" #default>
                  {{ t('Room.Cancel') }}
                </template>
                <template v-else #icon>
                  <IconPhone class="conference-mobile-leave-icon" :size="15" />
                </template>
              </TUIButton>
              <template #content>
                <div class="conference-mobile-leave-menu" role="menu">
                  <TUIButton variant="danger" block role="menuitem" @click="exit('end')">
                    {{ t('Room.End') }}
                  </TUIButton>
                  <TUIButton variant="ghost" block role="menuitem" @click="exit('leave')">
                    {{ t('Room.Leave') }}
                  </TUIButton>
                </div>
              </template>
            </TUIPopover>
          </div>
        </header>

        <main class="conference-mobile-stage">
          <TUIWatermark
            :content="watermarkText"
            :font="{ fontSize: 14 }"
            :gap="[84, 63]"
            :max-width="150"
          >
            <RoomViewMobile
              :hide-overlay="Boolean(participantViewUI)"
              :share-locked="annotating"
              :pip-participant="speakerStream?.participant"
            >
              <template #participantViewUI="{ participant, streamType }">
                <component
                  :is="participantViewUI"
                  v-if="participantViewUI"
                  :participant="participant"
                  :stream-type="streamType"
                />
              </template>
            </RoomViewMobile>
          </TUIWatermark>
          <CaptionOverlayMobile
            v-if="isCaptionShown"
            class="conference-mobile-caption"
            @open-settings="captionSettingsOpen = true"
          />
        </main>

        <footer class="conference-mobile-toolbar">
          <MicButtonMobile v-if="widgetVisible.MicWidget !== false" />
          <CameraButtonMobile v-if="widgetVisible.CameraWidget !== false" />
          <OverflowToolbarMobile class="conference-mobile-toolbar-overflow">
            <ParticipantButtonMobile v-if="widgetVisible.MemberWidget !== false" :active="activePanel === 'participants'" @click="togglePanel('participants')" />
            <ChatButtonMobile
              v-if="widgetVisible.RoomChatWidget !== false"
              :active="activePanel === 'chat'"
              :is-chat-active="activePanel === 'chat'"
              @click="togglePanel('chat')"
            />
            <CloudRecordingButtonMobile v-if="widgetVisible.RecordingWidget !== false" />
            <SummaryButtonMobile
              v-if="widgetVisible.SummaryWidget !== false"
              :panel-open="activePanel === 'minutes'"
              @toggle-panel="toggleMinutesPanel"
            />
            <AnnotationButtonMobile v-if="widgetVisible.AnnotationWidget !== false" @update:active="annotating = $event" />
            <SettingButtonMobile v-if="widgetVisible.SettingsWidget !== false" @click="settingsOpen = true" />
            <template #more>
              <LiveCaptionButtonMobile v-if="widgetVisible.AIToolsWidget !== false" />
              <TranscriptButtonMobile
                v-if="widgetVisible.AIToolsWidget !== false"
                :transcript-open="activePanel === 'transcript'"
                @toggle="togglePanel('transcript')"
              />
            </template>
          </OverflowToolbarMobile>
        </footer>

        <TUIPopup
          :open="activePanel === 'chat'"
          height="84%"
          :title="t('Chat.Title')"
          @update:open="!$event && closePanel('chat')"
        >
          <RoomChat class="conference-mobile-panel" mobile :active="activePanel === 'chat'" />
        </TUIPopup>
        <TUIPopup
          :open="activePanel === 'participants'"
          height="84%"
          :title="t('Participants.PanelCount', { count: participantCount })"
          @update:open="!$event && closePanel('participants')"
        >
          <ParticipantListMobile :load-contact-list="loadContactList" class="conference-mobile-panel" />
        </TUIPopup>
        <TUIPopup
          :open="activePanel === 'transcript'"
          height="84%"
          :title="t('AITools.RealtimeMessageList')"
          @update:open="!$event && closePanel('transcript')"
        >
          <TranscriptListMobile class="conference-mobile-panel" @open-settings="captionSettingsOpen = true" />
        </TUIPopup>
        <TUIPopup
          :open="activePanel === 'minutes'"
          height="78%"
          :title="t('Summary.InMeetingTitle')"
          @update:open="!$event && closePanel('minutes')"
        >
          <LiveSummary class="conference-mobile-panel" mobile />
        </TUIPopup>
        <CaptionSettingsMobile :open="captionSettingsOpen" @close="captionSettingsOpen = false" />

        <SettingsDialogMobile :open="settingsOpen" @close="settingsOpen = false" />
      </template>

      <div v-if="loadingText" class="conference-mobile-join-loading">
        <TUILoading variant="card" size="lg" :tip="loadingText" />
      </div>
      <TUIDialog
        :open="isPasswordRequired"
        :title="t('RoomEntry.PasswordTitle')"
        width="420px"
        :confirm-text="t('RoomEntry.Join')"
        :cancel-text="t('RoomEntry.Cancel')"
        :closable="false"
        :close-on-overlay="false"
        @confirm="submitPassword"
        @close="cancelPassword"
      >
        <TUIInput
          v-model="password"
          type="password"
          show-password
          :maxlength="6"
          text-align="center"
          auto-focus
          :status="passwordError ? 'error' : 'default'"
          @enter="submitPassword"
        />
        <p v-if="passwordError" class="conference-mobile-join-error">
          {{ passwordError }}
        </p>
      </TUIDialog>
    </div>
  </RoomKitProvider>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useLoginStore, useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-vue3/room';
import {
  IconPhone,
  RoomKitProvider,
  TUIButton,
  TUIDialog,
  TUIInput,
  TUILoading,
  TUIMessageBox,
  TUIPopover,
  TUIPopup,
  TUIWatermark,
  t,
} from '../../../base';
import { useRoomKitState } from '../../../core';
import { useRoomEntry } from '../../hooks/useRoomEntry';
import {
  AnnotationButtonMobile,
  CameraButtonMobile,
  CaptionOverlayMobile,
  CaptionSettingsMobile,
  ChatButtonMobile,
  CloudRecordingButtonMobile,
  CloudRecordingStatusMobile,
  CurrentRoomInfoMobile,
  LiveCaptionButtonMobile,
  LiveSummary,
  LocalNetworkInfoMobile,
  MicButtonMobile,
  ParticipantButtonMobile,
  ParticipantListMobile,
  RoomChat,
  RoomViewMobile,
  SettingButtonMobile,
  SettingsDialogMobile,
  SummaryButtonMobile,
  SummaryStatusMobile,
  TranscriptButtonMobile,
  TranscriptListMobile,
  TranscriptionStatusMobile,
  useASRState,
  useContactLoader,
  useShareLink,
  useSingleStageStream,
  useSummaryState,
} from '../../../features';
import OverflowToolbarMobile from '../../../layouts/OverflowToolbarMobile/index.vue';
import { useAutoPlayDialog } from './hooks/useAutoPlayDialog';
import { useRoomExit } from './hooks/useRoomExit';
import { useRoomTips } from './hooks/useRoomTips';
import { useStatusOverflow } from '../../../layouts/TopbarStatusButton/useStatusOverflow';

withDefaults(defineProps<{ roomName?: string }>(), { roomName: '' });

const emit = defineEmits<{
  leave: [];
}>();

const {
  isEnteringRoom,
  loadingText,
  isPasswordRequired,
  password,
  passwordError,
  submitPassword,
  cancelPassword,
} = useRoomEntry();
const { widgetVisible, shareLink: configuredLink, participantViewUI, contactList } = useRoomKitState();
const loadContactList = useContactLoader(contactList);
const shareLinkOf = useShareLink(configuredLink);
const annotating = ref(false);
const { currentRoom } = useRoomStore();
const { loginUserInfo } = useLoginStore();
const { localParticipant } = useRoomParticipantStore();
const watermarkText = computed(() => {
  const name = localParticipant.value?.nameCard || localParticipant.value?.userName || loginUserInfo.value?.nickname || '';
  const userID = localParticipant.value?.userID || loginUserInfo.value?.userID || '';
  return name && userID && name !== userID ? `${name} ${userID}` : (name || userID);
});
const shareLink = computed(() => shareLinkOf(currentRoom.value?.roomID));
// The share page's corner window follows the speaker, like the desktop mini window.
const { speakerStream } = useSingleStageStream();
const participantCount = computed(() => currentRoom.value?.participantCount ?? 0);
// Mounted before the join runs, so the recording notice catches the start event a late joiner receives.
useRoomTips({ onLeave: () => emit('leave') });
useAutoPlayDialog();

const { canEndRoom, leaveRoom, endRoom } = useRoomExit();
const leaveMenuOpen = ref(false);

async function exit(action: 'leave' | 'end') {
  leaveMenuOpen.value = false;
  if (action === 'end') {
    const confirmed = await TUIMessageBox.danger({
      title: t('Room.EndConfirmTitle'),
      message: t('Room.EndConfirmBody'),
      confirmText: t('Room.End'),
      cancelText: t('Cancel'),
      closable: false,
    });
    if (!confirmed) return;
  }
  await (action === 'end' ? endRoom() : leaveRoom());
  emit('leave');
}

const topbarRef = ref<HTMLElement | null>(null);
const statusCompact = useStatusOverflow(
  () => topbarRef.value?.querySelector<HTMLElement>('.current-room-info-mobile-meta') ?? null,
);

const activePanel = ref<string | null>(null);
const settingsOpen = ref(false);
const captionSettingsOpen = ref(false);
const { isCaptionShown } = useASRState();
const { isSummaryOn } = useSummaryState();

watch(activePanel, (id) => {
  if (id !== 'transcript') {
    captionSettingsOpen.value = false;
  }
});

watch(isSummaryOn, (on) => {
  if (!on) {
    closePanel('minutes');
  }
});

function togglePanel(id: string, open?: boolean) {
  if (open === true) {
    activePanel.value = id;
    return;
  }
  if (open === false) {
    closePanel(id);
    return;
  }
  activePanel.value = activePanel.value === id ? null : id;
}

function closePanel(id: string) {
  if (activePanel.value === id) {
    activePanel.value = null;
  }
}

function toggleMinutesPanel(open: boolean) {
  togglePanel('minutes', open);
}
</script>

<style scoped lang="scss">
.conference-mobile-root {
  height: 100%;
}

.conference-mobile-root :deep(.rk-root-slot) {
  height: 100%;
}

.conference-mobile {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  color: var(--rk-text-primary);
  background: var(--rk-bg-surface);
}

.conference-mobile-topbar {
  position: relative;
  z-index: 5;
  display: flex;
  flex-shrink: 0;
  gap: 12px;
  align-items: center;
  min-height: calc(48px + env(safe-area-inset-top));
  padding: calc(env(safe-area-inset-top) + 6px) 16px 6px;
}

.conference-mobile-leave {
  flex-shrink: 0;
  margin-right: -4px;
  margin-left: auto;
}

.rk-btn.conference-mobile-leave-trigger {
  min-width: 54px;
  height: 28px;
  padding: 0 14px;
  font-size: var(--rk-fs-md);
  border: none;
  border-radius: var(--rk-radius-pill);
}

.rk-btn.conference-mobile-leave-trigger.is-open,
.rk-btn.conference-mobile-leave-trigger.is-open:hover {
  font-weight: 500;
  color: var(--rk-text-primary);
  background: color-mix(in srgb, var(--rk-text-primary) 12%, transparent);
}

.conference-mobile-leave-icon {
  transform: rotate(135deg);
}

.conference-mobile-leave-menu {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 176px;
  padding: 8px;
}

.conference-mobile-leave-menu > .rk-btn {
  height: 44px;
  font-size: 15px;
  font-weight: 500;
  border: none;
  border-radius: 10px;
}

.conference-mobile-leave-menu > .rk-btn-ghost {
  background: color-mix(in srgb, var(--rk-text-primary) 6%, transparent);
}

.conference-mobile-join-loading {
  position: absolute;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--rk-bg-overlay);
  backdrop-filter: blur(8px);
}

.conference-mobile-join-error {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--rk-danger);
  text-align: center;
}

.conference-mobile-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.conference-mobile-toolbar {
  position: relative;
  z-index: 5;
  display: flex;
  flex-shrink: 0;
  gap: 12px;
  align-items: center;
  justify-content: center;
  height: calc(64px + env(safe-area-inset-bottom));
  padding: 0 16px env(safe-area-inset-bottom);
}

.conference-mobile-toolbar > :not(.conference-mobile-toolbar-overflow) {
  flex-shrink: 0;
}

/* The panels pad and scroll themselves, so they bleed over TUIPopup's 16px body padding. */
.conference-mobile-panel {
  height: 100%;
  margin: 0 -16px;
}
</style>

<style lang="scss">
.rk-popup:has(.live-summary.is-mobile) {
  .rk-popup-handle {
    padding-bottom: 4px;
  }

  .rk-popup-head {
    height: 44px;
    padding: 0 16px;
  }
}
</style>
