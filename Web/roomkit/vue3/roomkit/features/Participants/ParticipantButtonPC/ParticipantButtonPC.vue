<template>
  <ToolbarButtonPC
    :label="label || t('Participants.Panel')"
    :icon="IconMembers"
    :active="active"
    @click="emit('click')"
  >
    <template #icon>
      <IconMembers :size="22" />
    </template>
    <template #badge>
      <span v-if="count > 0" class="participant-button-badge" aria-hidden="true">{{ countLabel }}</span>
    </template>
  </ToolbarButtonPC>
</template>

<script setup lang="ts">
import { IconMembers, t } from '../../../base';
import ToolbarButtonPC from '../../../layouts/ToolbarButtonPC/ToolbarButtonPC.vue';
import { useParticipantCount } from '../participantData';

withDefaults(defineProps<{ active?: boolean; label?: string }>(), { active: false, label: '' });
const emit = defineEmits<{ click: [] }>();

const { count, countLabel } = useParticipantCount();
</script>

<style scoped lang="scss" src="./ParticipantButtonPC.scss"></style>
