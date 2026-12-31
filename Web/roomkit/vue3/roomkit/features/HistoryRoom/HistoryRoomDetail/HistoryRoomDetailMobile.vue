<template>
  <section
    v-if="open"
    ref="indexRef"
    class="history-room-page"
    tabindex="-1"
    :inert="detailPageOpen"
    :aria-label="t('HistoryRoom.Title')"
  >
    <header class="history-room-page-header">
      <button
        type="button"
        class="history-room-page-back"
        :aria-label="t('Schedule.Back')"
        @click="closeAll"
      >
        <IconChevron class="history-room-page-back-icon" :size="22" />
      </button>
      <strong class="history-room-page-title">{{ t('HistoryRoom.Title') }}</strong>
    </header>
    <div class="history-room-page-body">
      <HistoryRoomList mobile @select="selectRecord" />
    </div>
  </section>

  <section
    v-if="detailPageOpen && selectedRecord"
    ref="detailRef"
    class="history-room-page history-room-detail"
    tabindex="-1"
    :aria-label="t('Schedule.ShareTitleDetail')"
  >
    <header class="history-room-page-header">
      <button
        type="button"
        class="history-room-page-back"
        :aria-label="t('Schedule.Back')"
        @click="closeDetail"
      >
        <IconChevron class="history-room-page-back-icon" :size="22" />
      </button>
      <strong class="history-room-page-title">{{ t('Schedule.ShareTitleDetail') }}</strong>
    </header>
    <div ref="contentRef" class="history-room-content">
      <HistoryRoomInfo :record="selectedRecord" mobile show-title />
      <HistoryRoomSummary
        v-if="selectedRecord.summaryStatus !== 'none'"
        :record="selectedRecord"
        :content="selectedRecord.summaryContent ?? ''"
        mobile
      />
    </div>
  </section>

  <TUIPopup
    :open="sheetOpen"
    height="auto"
    @update:open="onSheetOpenChange"
  >
    <template #header>
      <span class="history-room-sheet-title">{{ t('Schedule.ShareTitleDetail') }}</span>
      <button
        type="button"
        class="history-room-sheet-close"
        @click="closeDetail"
      >
        {{ t('HistoryRoom.Close') }}
      </button>
    </template>
    <div v-if="selectedRecord" class="history-room-sheet-body">
      <HistoryRoomInfo :record="selectedRecord" mobile show-title sheet />
    </div>
  </TUIPopup>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { IconChevron, TUIPopup, t } from '../../../base';
import { useHistoryRoomState, type HistoryRoomRecord } from '../useHistoryRoomState';
import HistoryRoomList from '../HistoryRoomList/HistoryRoomList.vue';
import HistoryRoomInfo from './HistoryRoomInfo.vue';
import HistoryRoomSummary from './HistoryRoomSummary.vue';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  'update:open': [open: boolean];
}>();

const indexRef = ref<HTMLElement | null>(null);
const detailRef = ref<HTMLElement | null>(null);
const contentRef = ref<HTMLElement | null>(null);
const selectedRecordId = ref('');
const directDetail = ref(false);
const { useHistoryRoomDetail } = useHistoryRoomState();
const selectedRecord = useHistoryRoomDetail(() => selectedRecordId.value);
const isInfoOnly = computed(() => selectedRecord.value?.summaryStatus === 'none');
const sheetOpen = computed(() => props.open && !directDetail.value && Boolean(selectedRecord.value) && isInfoOnly.value);
const detailPageOpen = computed(() => (
  (props.open || directDetail.value)
  && Boolean(selectedRecord.value)
  && (!isInfoOnly.value || directDetail.value)
));

function focusDetail() {
  void nextTick(() => {
    if (contentRef.value) {
      contentRef.value.scrollTop = 0;
    }
    detailRef.value?.focus({ preventScroll: true });
  });
}

function selectRecord(record: HistoryRoomRecord) {
  directDetail.value = false;
  selectedRecordId.value = record.id;
  if (record.summaryStatus !== 'none') {
    focusDetail();
  }
}

function openDetail(recordId: string) {
  if (!recordId) {
    return;
  }
  directDetail.value = !props.open;
  selectedRecordId.value = recordId;
  focusDetail();
}

function closeDetail() {
  selectedRecordId.value = '';
  if (directDetail.value) {
    directDetail.value = false;
    return;
  }
  void nextTick(() => {
    indexRef.value?.focus({ preventScroll: true });
  });
}

function closeAll() {
  directDetail.value = false;
  selectedRecordId.value = '';
  emit('update:open', false);
}

function onSheetOpenChange(nextOpen: boolean) {
  if (!nextOpen) {
    closeDetail();
  }
}

watch(() => props.open, (isOpen) => {
  if (!isOpen) {
    if (!directDetail.value) {
      selectedRecordId.value = '';
    }
    return;
  }
  directDetail.value = false;
  void nextTick(() => {
    indexRef.value?.focus({ preventScroll: true });
  });
});

defineExpose({
  openDetail,
  close: closeAll,
  isActive: computed(() => props.open || detailPageOpen.value),
});

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || sheetOpen.value) {
    return;
  }
  if (detailPageOpen.value) {
    closeDetail();
  } else if (props.open) {
    closeAll();
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
});
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as mixins;
@use '../../Summary/mixin' as *;

.history-room-page {
  @include summary-column;

  position: absolute;
  inset: 0;
  z-index: 24;
  background: var(--rk-bg-page);
  outline: none;
}

.history-room-detail {
  z-index: 25;
}

.history-room-page-header {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  height: 50px;
}

.history-room-page-back {
  @include mixins.icon-button(44px);

  position: absolute;
  inset-inline-start: 4px;
  color: inherit;

  &:active {
    color: var(--rk-brand);
  }
}

.history-room-page-back-icon {
  transform: rotate(90deg);
}

.history-room-page-title {
  font-size: 17px;
  font-weight: 600;
}

.history-room-page-body {
  @include summary-column;

  flex: 1;
  min-height: 0;
}

.history-room-content {
  flex: 1;
  min-height: 0;
  padding: 4px 12px 20px;
  overflow-y: auto;
  overscroll-behavior: contain;

  > * + * {
    margin-top: 12px;
  }
}

.history-room-sheet-title {
  flex: 1;
  font-size: var(--rk-fs-lg);
  font-weight: 600;
}

.history-room-sheet-close {
  flex: none;
  padding: 4px 2px;
  font: inherit;
  font-size: var(--rk-fs-md);
  font-weight: 500;
  color: var(--rk-text-secondary);
  cursor: pointer;
  background: none;
  border: 0;

  &:active {
    color: var(--rk-brand);
  }
}

.history-room-sheet-body {
  padding-bottom: 16px;
  margin: 0 -16px;
}
</style>
