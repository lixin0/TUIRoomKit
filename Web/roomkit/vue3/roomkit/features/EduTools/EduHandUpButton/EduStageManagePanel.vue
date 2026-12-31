<template>
  <div
    ref="panelRef"
    class="edu-stage-manage-panel"
    :class="{ 'is-dragging': isDragging }"
  >
    <button type="button" class="edu-stage-manage-close" :title="t('RoomCommon.Close')" @click="emit('close')">
      <IconClose :size="12" />
    </button>

    <section class="edu-stage-manage-section">
      <header class="edu-stage-manage-section-head">
        <span class="edu-stage-manage-section-title">
          {{ t('Education.Hands.StageTitle') }}
          <em>{{ stageCount }}</em>
        </span>
        <button
          type="button"
          class="edu-stage-manage-clear-btn"
          :disabled="!stagedStudents.length"
          @click="stage.removeAllStage()"
        >
          {{ t('Education.Hands.AllDown') }}
        </button>
      </header>
      <ul class="edu-stage-manage-list">
        <li v-for="student in stagedStudents" :key="student.userID" class="edu-stage-manage-item">
          <span class="edu-stage-manage-name">{{ participantDisplayName(student) }}</span>
          <span class="edu-stage-manage-actions">
            <BoardAuthButton
              class="edu-stage-manage-icon-btn is-board"
              :participant="student"
              is-teacher
              :size="16"
            />
            <TrophyButton
              class="edu-stage-manage-icon-btn is-trophy"
              :participant="student"
              is-teacher
              show-count
              :size="16"
            />
            <button type="button" class="edu-stage-manage-action-btn is-secondary" @click="stage.removeStage(student)">
              {{ t('Education.Roster.MoveDown') }}
            </button>
          </span>
        </li>
        <li v-if="!stagedStudents.length" class="edu-stage-manage-empty">
          {{ t('Education.Hands.StageEmpty') }}
        </li>
      </ul>
    </section>

    <section class="edu-stage-manage-section">
      <header class="edu-stage-manage-section-head">
        <span class="edu-stage-manage-section-title">
          {{ t('Education.Hands.Title') }}
          <em>{{ handUpList.length }}</em>
        </span>
        <button
          type="button"
          class="edu-stage-manage-clear-btn"
          :disabled="!handUpList.length"
          @click="stage.clearAllHandUp()"
        >
          {{ t('Education.Hands.Clear') }}
        </button>
      </header>
      <ul class="edu-stage-manage-list">
        <li v-for="student in handUpList" :key="student.userID" class="edu-stage-manage-item">
          <span class="edu-stage-manage-name">{{ participantDisplayName(student) }}</span>
          <span class="edu-stage-manage-actions">
            <button type="button" class="edu-stage-manage-action-btn" @click="stage.moveStudentOnStage(student)">
              {{ t('Education.Roster.MoveUp') }}
            </button>
            <button type="button" class="edu-stage-manage-action-btn is-secondary" @click="stage.ignoreHandUp(student)">
              {{ t('Education.Hands.Ignore') }}
            </button>
          </span>
        </li>
        <li v-if="!handUpList.length" class="edu-stage-manage-empty">
          {{ t('Education.Hands.Empty') }}
        </li>
      </ul>
    </section>

    <footer class="edu-stage-manage-footer">
      <span>{{ t('Education.Hands.AutoStage') }}</span>
      <TUISwitch size="sm" :model-value="autoStage" @change="stage.toggleAutoStage()" />
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { IconClose, TUISwitch, t, useDrag } from '../../../base';
import { participantDisplayName } from '../../Participants/participantData';
import BoardAuthButton from '../ClassControls/BoardAuthButton.vue';
import TrophyButton from '../ClassControls/TrophyButton.vue';
import { MAX_STUDENT_STAGE_SEATS } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';

const props = defineProps<{
  stage: EduSmallClassStage;
}>();

const emit = defineEmits<{
  close: [];
}>();

const { stagedStudents, handUpList, autoStage } = props.stage;
const stageCount = computed(() => `${stagedStudents.value.length}/${MAX_STUDENT_STAGE_SEATS}`);

const panelRef = ref<HTMLElement | null>(null);
const VIEWPORT_PAD = 8;
let dragOrigin = { left: 0, top: 0 };

function placePanel(viewportLeft: number, viewportTop: number) {
  const panel = panelRef.value;
  const parent = panel?.offsetParent;
  if (!panel || !(parent instanceof HTMLElement)) return;
  const parentRect = parent.getBoundingClientRect();
  const left = viewportLeft - parentRect.left;
  const top = viewportTop - parentRect.top;
  panel.style.right = 'auto';
  panel.style.bottom = 'auto';
  panel.style.left = `${Math.max(VIEWPORT_PAD - parentRect.left, Math.min(left, window.innerWidth - VIEWPORT_PAD - panel.offsetWidth - parentRect.left))}px`;
  panel.style.top = `${Math.max(VIEWPORT_PAD - parentRect.top, Math.min(top, window.innerHeight - VIEWPORT_PAD - panel.offsetHeight - parentRect.top))}px`;
}

const { isDragging } = useDrag(panelRef, {
  handle: (event) => {
    const { target } = event;
    return target instanceof Element
      && !target.closest('button, a, input, textarea, select, .edu-stage-manage-list');
  },
  onStart: () => {
    const rect = panelRef.value?.getBoundingClientRect();
    if (rect) dragOrigin = { left: rect.left, top: rect.top };
  },
  onDrag: ({ dx, dy }) => {
    placePanel(dragOrigin.left + dx, dragOrigin.top + dy);
  },
});

function keepPanelInView() {
  const panel = panelRef.value;
  if (!panel || panel.style.left === '') return;
  const rect = panel.getBoundingClientRect();
  placePanel(rect.left, rect.top);
}

onMounted(() => window.addEventListener('resize', keepPanelInView));
onBeforeUnmount(() => window.removeEventListener('resize', keepPanelInView));
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins';
@use '../mixin' as edu-mixins;

.edu-stage-manage-panel {
  @include mixins.edu-float-panel;

  position: absolute;
  right: calc(100% + 8px);
  bottom: 0;
  z-index: 2;
  width: max-content;
  min-width: 280px;
  max-width: min(440px, calc(100vw - 24px));
  font-size: var(--rk-fs-md);
  pointer-events: auto;
  cursor: grab;

  &.is-dragging {
    cursor: grabbing;
  }
}

.edu-stage-manage-close {
  @include mixins.icon-button(24px);

  position: absolute;
  top: 7px;
  right: 8px;
  color: var(--rk-text-secondary);
  border-radius: 6px;

  &:hover {
    color: var(--rk-text-primary);
    background: var(--rk-bg-hover);
  }
}

.edu-stage-manage-section-head {
  display: flex;
  gap: 8px;
  align-items: center;
  padding-right: 10px;
}

.edu-stage-manage-section:first-of-type .edu-stage-manage-section-head {
  padding-right: 40px;
}

.edu-stage-manage-section-title {
  display: flex;
  flex: 1;
  gap: 6px;
  align-items: center;
  padding: 10px 0 8px 14px;
  font-size: var(--rk-fs-sm);
  font-weight: 600;
  color: var(--rk-text-secondary);

  em {
    font-style: normal;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
}

.edu-stage-manage-clear-btn,
.edu-stage-manage-action-btn {
  font-size: var(--rk-fs-sm);
  color: var(--rk-brand);
  white-space: nowrap;
  cursor: pointer;
  border: 0;
}

.edu-stage-manage-clear-btn {
  flex: none;
  height: 22px;
  padding: 0 6px;
  background: transparent;
  border-radius: 5px;

  &:disabled {
    color: var(--rk-text-tertiary);
    cursor: not-allowed;
  }

  &:hover:not(:disabled) {
    background: var(--rk-brand-soft);
  }
}

.edu-stage-manage-section + .edu-stage-manage-section,
.edu-stage-manage-footer {
  position: relative;

  &::before {
    position: absolute;
    top: 0;
    right: 14px;
    left: 14px;
    height: 1px;
    content: '';
    background: var(--rk-border);
  }
}

.edu-stage-manage-list {
  max-height: 280px;
  padding: 0;
  margin: 0;
  overflow-y: auto;
  list-style: none;
  cursor: default;
}

.edu-stage-manage-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
  padding: 6px 14px;

  &:last-child {
    padding-bottom: 10px;
  }
}

.edu-stage-manage-name {
  @include mixins.ellipsis;
}

.edu-stage-manage-actions {
  display: flex;
  gap: 4px;
  align-items: center;
}

.edu-stage-manage-icon-btn {
  @include mixins.icon-button(28px);

  position: relative;
  color: var(--rk-text-tertiary);
  border-radius: 4px;

  &:hover {
    color: var(--rk-text-primary);
    background: var(--rk-bg-hover);
  }

  @include edu-mixins.edu-board-trophy-control-states;
}

.edu-stage-manage-action-btn {
  height: 26px;
  padding: 0 10px;
  font-weight: 500;
  background: var(--rk-brand-soft);
  border-radius: 6px;

  &:hover {
    background: color-mix(in srgb, var(--rk-brand) 24%, transparent);
  }

  &.is-secondary {
    color: var(--rk-text-secondary);
    background: var(--rk-bg-hover);

    &:hover {
      color: var(--rk-text-primary);
      background: color-mix(in srgb, var(--rk-text-primary) 12%, transparent);
    }
  }
}

.edu-stage-manage-empty {
  padding: 18px 16px 22px;
  font-size: var(--rk-fs-sm);
  line-height: 1.4;
  color: var(--rk-text-secondary);
  text-align: center;
}

.edu-stage-manage-footer {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  padding: 10px 14px;
}
</style>
