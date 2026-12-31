<template>
  <div class="edu-roster-row" :class="{ 'is-me': row.isSelf, 'is-offline': row.isOffline }">
    <div class="edu-roster-name">
      <TUIAvatar class="edu-roster-name-avatar" :src="row.avatarUrl" :alt="row.name" :size="28" />
      <span class="edu-roster-name-text">{{ row.name }}</span>
      <em v-if="row.isTeacher" class="edu-roster-tag is-teacher">{{ t('Education.Roster.Teacher') }}</em>
      <em v-if="row.isSelf" class="edu-roster-tag is-me">{{ t('Participants.Me') }}</em>
      <em v-if="row.isOffline" class="edu-roster-tag is-away">{{ t('Education.Roster.Offline') }}</em>
    </div>
    <template v-if="row.isOffline">
      <span v-for="key in columns" :key="key" class="edu-roster-cell" :class="`is-${key}`">
        <span class="edu-roster-cell-dash" aria-hidden="true">–</span>
      </span>
    </template>
    <template v-else>
      <template v-for="key in columns" :key="key">
        <span v-if="isDash(key)" class="edu-roster-cell" :class="`is-${key}`">
          <span class="edu-roster-cell-dash" aria-hidden="true">–</span>
        </span>
        <MicControlButton
          v-else-if="key === 'mic'"
          class="edu-roster-cell is-mic"
          :participant="participant"
          :is-teacher="isTeacher"
          :can-toggle-own-device="canToggleOwnDevice"
          :disabled="offStageStudentLocked"
          :size="16"
        />
        <CameraControlButton
          v-else-if="key === 'cam'"
          class="edu-roster-cell is-cam"
          :participant="participant"
          :is-teacher="isTeacher"
          :can-toggle-own-device="canToggleOwnDevice"
          :disabled="offStageStudentLocked"
          :size="16"
        />
        <TrophyButton
          v-else-if="key === 'trophy'"
          class="edu-roster-cell is-trophy"
          :participant="participant"
          :is-teacher="isTeacher"
          show-count
          :size="16"
        />
        <EduStageToggleButton
          v-else-if="key === 'on-stage'"
          class="edu-roster-cell is-on-stage"
          :participant="participant"
          :stage="stage"
          :is-teacher="isTeacher"
          :size="16"
        />
        <EduRosterHandUpButton
          v-else-if="key === 'hand-up'"
          class="edu-roster-cell is-hand-up"
          :participant="participant"
          :stage="stage"
          :is-teacher="isTeacher"
          :disabled="offStageStudentLocked"
        />
        <BoardAuthButton
          v-else-if="key === 'board'"
          class="edu-roster-cell is-board"
          :participant="participant"
          :is-teacher="isTeacher"
          :disabled="offStageStudentLocked"
          :size="16"
        />
        <component
          :is="canModerate ? 'button' : 'span'"
          v-else
          class="edu-roster-cell"
          :class="[`is-${key}`, { 'is-on': key === 'mute' && isMuted }]"
          :type="canModerate ? 'button' : undefined"
          :title="t(key === 'mute' ? (isMuted ? 'Education.Roster.Unmute' : 'Education.Roster.Mute') : 'Education.Roster.Remove')"
          :aria-label="t(key === 'mute' ? (isMuted ? 'Education.Roster.Unmute' : 'Education.Roster.Mute') : 'Education.Roster.Remove')"
          @click="moderate(key)"
        >
          <IconBan v-if="key === 'mute'" :size="16" />
          <IconKick v-else :size="16" />
        </component>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IconBan, IconKick, TUIAvatar, TUIToast, t } from '../../../base';
import type { RoomParticipant } from 'tuikit-atomicx-vue3/room';
import BoardAuthButton from '../../EduTools/ClassControls/BoardAuthButton.vue';
import CameraControlButton from '../../EduTools/ClassControls/CameraControlButton.vue';
import EduRosterHandUpButton from '../../EduTools/ClassControls/EduRosterHandUpButton.vue';
import EduStageToggleButton from '../../EduTools/ClassControls/EduStageToggleButton.vue';
import MicControlButton from '../../EduTools/ClassControls/MicControlButton.vue';
import TrophyButton from '../../EduTools/ClassControls/TrophyButton.vue';
import { StageCode, getStudentStageCode } from '../../EduTools/classroomProtocol';
import type { EduSmallClassStage } from '../../EduTools/useEduSmallClassStage';
import { useParticipantActions } from '../../Participants/participantActions';

/** Roster cell columns; each entry renders one cell after the name. */
export type EduRosterColumnKey = 'on-stage' | 'hand-up' | 'mic' | 'cam' | 'trophy' | 'board' | 'mute' | 'kick';

/** One roster row. Offline rows are booked students who have not entered. */
export interface EduRosterRowData {
  /** Present members only. Offline rows have no room participant. */
  participant?: RoomParticipant;
  userID: string;
  name: string;
  avatarUrl: string;
  isSelf: boolean;
  /** The room owner row, pinned on top; trophy/board/mute/kick show a dash on it. */
  isTeacher: boolean;
  /** Booked for the class, but not in the room yet. Every action cell is a dash. */
  isOffline: boolean;
  trophyCount: number;
}

const props = defineProps<{
  row: EduRosterRowData;
  columns: EduRosterColumnKey[];
  /** The room owner is the teacher in the onetoone classroom. */
  isTeacher: boolean;
  stage?: EduSmallClassStage;
}>();

const { toggleChat, kick } = useParticipantActions({ education: true });

function canToggleOwnDevice(): boolean {
  if (!props.stage || props.stage.canUseLocalDevices.value) {
    return true;
  }
  TUIToast.info(t('Education.Toast.StageForMic'));
  return false;
}

/** Online rows always carry a participant; the offline branch never reads this. */
const participant = computed((): RoomParticipant => {
  const current = props.row.participant;
  if (!current) throw new Error('Online roster row is missing its participant');
  return current;
});
const isMuted = computed(() => Boolean(props.row.participant?.isMessageDisabled));
const offStageStudentLocked = computed(() => (
  !!props.stage
  && props.isTeacher
  && !props.row.isTeacher
  && getStudentStageCode(props.row.participant) !== StageCode.Staged
));
/** Muting and removing are the teacher's, on anyone but themselves. */
const canModerate = computed(() => props.isTeacher && !props.row.isSelf);

function moderate(key: EduRosterColumnKey) {
  const current = props.row.participant;
  if (!canModerate.value || !current) return;
  if (key === 'mute') void toggleChat(current);
  else void kick(current);
}

/** Columns that make no sense on the teacher row render a plain dash instead of an icon. */
const DASH_KEYS: EduRosterColumnKey[] = ['on-stage', 'hand-up', 'trophy', 'board', 'mute', 'kick'];
function isDash(key: EduRosterColumnKey): boolean {
  return props.row.isTeacher && DASH_KEYS.includes(key);
}
</script>

<style scoped lang="scss" src="./EduRosterRow.scss"></style>
