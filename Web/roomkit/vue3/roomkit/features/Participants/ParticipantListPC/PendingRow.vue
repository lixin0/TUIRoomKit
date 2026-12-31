<template>
  <div class="pending-row">
    <TUIAvatar class="pending-row-avatar" :src="row.avatarUrl" :alt="row.name" :size="32" />
    <span class="pending-row-name">{{ row.name }}</span>
    <div class="pending-row-actions">
      <span v-if="showNoAnswer" class="pending-row-state is-failed">
        {{ t('Participants.NoAnswer') }}
      </span>
      <span v-else-if="row.callState === 'calling'" class="pending-row-state is-calling">
        <IconPhone :size="14" />
        <span>{{ t('Participants.Calling') }}</span>
      </span>
      <button
        v-else
        class="pending-row-state is-idle"
        type="button"
        :title="t('Participants.Call')"
        :aria-label="t('Participants.Call')"
        @click="callOne(row.participant)"
      >
        <IconPhone :size="14" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { IconPhone, TUIAvatar, t } from '../../../base';
import { useParticipantCall } from '../participantActions';
import type { PendingRowData } from '../participantData';

const props = defineProps<{
  row: PendingRowData;
}>();

const { callOne } = useParticipantCall();
const showNoAnswer = ref(false);
watch(() => props.row.callState, (state, _, onCleanup) => {
  showNoAnswer.value = state === 'no-answer';
  if (!showNoAnswer.value) return;
  const timer = setTimeout(() => { showNoAnswer.value = false; }, 2000);
  onCleanup(() => clearTimeout(timer));
});
</script>

<style scoped lang="scss" src="./PendingRow.scss"></style>
