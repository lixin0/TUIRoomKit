<template>
  <div class="history-room-list" :class="{ 'is-mobile': mobile }">
    <div v-if="!groups.length" class="history-room-list-empty" role="status">
      {{ t('HistoryRoom.Empty') }}
    </div>
    <section
      v-for="group in groups"
      :key="group.key"
      class="history-room-group"
    >
      <h3 class="history-room-day">
        {{ group.heading.label }}
        <span>{{ group.heading.extra }}</span>
      </h3>
      <div class="history-room-day-card">
        <div
          v-for="record in group.records"
          :key="record.id"
          class="history-room-row"
          role="button"
          tabindex="0"
          @click="emit('select', record)"
          @keydown.enter.prevent="emit('select', record)"
          @keydown.space.prevent="emit('select', record)"
        >
          <span class="history-room-time">{{ formatTimestampToTime(record.startTime, 'HH:mm') }}</span>
          <span class="history-room-length">{{ formatHistoryRoomDuration(record) }}</span>
          <strong class="history-room-subject" :title="record.roomName">{{ record.roomName }}</strong>
          <span class="history-room-meta">
            <span v-if="hostLabel(record)" class="history-room-host">{{ hostLabel(record) }}</span>
            <span v-if="!mobile && guestsLabel(record)" class="history-room-guests">{{ guestsLabel(record) }}</span>
            <span class="history-room-attendees">{{ t('HistoryRoom.TotalPeople', { count: record.totalCount }) }}</span>
          </span>
          <span v-if="record.summaryStatus !== 'none'" class="history-room-badges">
            <span v-if="record.summaryStatus === 'generating'" class="history-room-generating">
              <span class="history-room-generating-ring" aria-hidden="true" />
              <span>{{ t('HistoryRoom.Generating') }}</span>
            </span>
            <TUITooltip
              v-else-if="record.summaryStatus === 'ready'"
              :content="t('Summary.ShortTitle')"
              placement="top"
              :disabled="mobile"
            >
              <span class="history-room-badge-icon" role="img" :aria-label="t('Summary.ShortTitle')">
                <IconMinutes :size="18" />
              </span>
            </TUITooltip>
          </span>
          <IconChevron v-if="!mobile" class="history-room-next" :size="16" aria-hidden="true" />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IconChevron, IconMinutes, TUITooltip, t, useI18n } from '../../../base';
import { formatTimestampToTime } from '../../../utils/formatTimestamp';
import {
  formatHistoryRoomDuration,
  useHistoryRoomState,
  type HistoryRoomRecord,
} from '../useHistoryRoomState';

defineProps<{
  mobile?: boolean;
}>();

const emit = defineEmits<{
  select: [record: HistoryRoomRecord];
}>();

const { language } = useI18n();
const { historyRoomList } = useHistoryRoomState();

function getDayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

const groups = computed(() => {
  const groupsByDay = new Map<string, HistoryRoomRecord[]>();
  for (const record of historyRoomList.value) {
    const dayKey = getDayKey(new Date(record.startTime));
    const records = groupsByDay.get(dayKey);
    if (records) {
      records.push(record);
    } else {
      groupsByDay.set(dayKey, [record]);
    }
  }
  return Array.from(groupsByDay, ([key, records]) => ({
    key,
    records,
    heading: dayHeading(records[0]),
  }));
});

function dayHeading(record: HistoryRoomRecord): { label: string; extra: string } {
  const date = new Date(record.startTime);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const dateText = date.toLocaleDateString(language.value, {
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
    month: 'short',
    day: 'numeric',
  });
  if (getDayKey(date) === getDayKey(today)) {
    return { label: t('Calendar.Today'), extra: dateText };
  }
  if (getDayKey(date) === getDayKey(yesterday)) {
    return { label: t('Calendar.Yesterday'), extra: dateText };
  }
  return {
    label: dateText,
    extra: date.toLocaleDateString(language.value, { weekday: 'short' }),
  };
}

function hostLabel(record: HistoryRoomRecord): string {
  return record.hostName ? `${t('RoomInfo.Host')} ${record.hostName}` : '';
}

function guestsLabel(record: HistoryRoomRecord): string {
  if (!record.attendees.length) {
    return '';
  }
  const names = record.attendees.join(t('Schedule.NameSep'));
  const key = record.totalCount > record.attendees.length + 1 ? 'HistoryRoom.MoreGuests' : 'HistoryRoom.Guests';
  return t(key, { names });
}
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as mixins;

.history-room-list {
  --history-room-inset: 12px;
  --history-room-card-bg: color-mix(in srgb, var(--rk-text-primary) 2%, var(--rk-bg-surface));
  --history-room-group-gap: 18px;

  display: flex;
  flex-direction: column;
  height: 100%;
  margin-inline: calc(-1 * var(--history-room-inset));
  overflow: auto;
  overscroll-behavior: contain;
  font-variant-numeric: tabular-nums;
  color: var(--rk-text-secondary);
}

.history-room-list-empty {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 160px;
  padding: 24px 16px;
  font-size: var(--rk-fs-md);
  color: var(--rk-text-tertiary);
  text-align: center;
}

.history-room-group {
  --history-room-time-width: 55px;
  --history-room-row-gap: 12px;

  container: history-room-group / inline-size;

  & + & {
    margin-top: var(--history-room-group-gap);
  }
}

.history-room-day {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin: 0 var(--history-room-inset) 7px;
  font-size: 14px;
  font-weight: 620;
  line-height: 20px;
  color: var(--rk-text-primary);

  span {
    font-size: 12px;
    font-weight: 400;
    line-height: 18px;
    color: var(--rk-text-tertiary);
  }
}

.history-room-day-card {
  background: var(--history-room-card-bg);
  border-radius: var(--rk-radius-lg);
}

.history-room-next {
  grid-area: 1 / 4 / 3;
  justify-self: center;
  color: var(--rk-brand);
  opacity: 0;
  transition: opacity var(--rk-duration) var(--rk-ease);
  transform: rotate(-90deg);
}

.history-room-row {
  position: relative;
  display: grid;
  grid-template-columns: var(--history-room-time-width) minmax(0, 1fr) auto 12px;
  gap: 4px var(--history-room-row-gap);
  align-items: center;
  min-height: 64px;
  padding: 12px var(--history-room-inset);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--rk-duration) var(--rk-ease);

  &:first-child {
    border-start-start-radius: inherit;
    border-start-end-radius: inherit;
  }

  &:last-child {
    border-end-start-radius: inherit;
    border-end-end-radius: inherit;
  }

  &:hover,
  &:focus-visible {
    background: color-mix(in srgb, var(--rk-brand) 5%, transparent);

    .history-room-next {
      opacity: 1;
    }
  }

  &:active {
    background: var(--rk-brand-soft);
  }
}

.history-room-row + .history-room-row::before {
  position: absolute;
  inset-inline: calc(var(--history-room-inset) + var(--history-room-time-width) + var(--history-room-row-gap)) var(--history-room-inset);
  top: 0;
  height: 1px;
  content: '';
  background: color-mix(in srgb, var(--rk-text-primary) 5%, transparent);
}

.history-room-time {
  grid-area: 1 / 1;
  font-size: 14px;
  font-weight: 500;
  line-height: 21px;
}

.history-room-length {
  grid-area: 2 / 1;
  align-self: start;
}

.history-room-subject,
.history-room-host,
.history-room-guests {
  @include mixins.ellipsis;
}

.history-room-subject {
  grid-area: 1 / 2;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  color: var(--rk-text-primary);
}

.history-room-meta,
.history-room-badges,
.history-room-generating {
  display: flex;
  align-items: center;
}

.history-room-meta {
  grid-area: 2 / 2;
  gap: 10px;
}

.history-room-attendees {
  flex: none;
}

.history-room-host {
  flex-shrink: 0;
  max-width: 46%;
}

.history-room-host:has(+ .history-room-guests) {
  padding-inline-end: 10px;
  line-height: 14px;
  border-inline-end: 1px solid var(--rk-border-strong);
}

.history-room-badges {
  grid-area: 1 / 3 / 3;
  gap: 8px;
}

.history-room-badge-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  transition: color var(--rk-duration) var(--rk-ease);

  &:hover {
    color: var(--rk-brand);
  }
}

.history-room-generating {
  gap: 4px;
}

.history-room-generating-ring {
  flex: none;
  width: 14px;
  height: 14px;
  border: 1.6px solid color-mix(in srgb, currentcolor 22%, transparent);
  border-top-color: currentcolor;
  border-radius: 50%;
}

.history-room-list.is-mobile {
  --history-room-inset: 14px;
  --history-room-card-bg: var(--rk-bg-surface);
  --history-room-group-gap: 14px;

  padding: 8px 16px 16px;
  margin-inline: 0;

  .history-room-day {
    margin: 0 0 6px;
    font-size: 13px;
    color: var(--rk-text-secondary);
  }

  .history-room-row {
    --history-room-time-width: 48px;
    --history-room-row-gap: 10px;

    grid-template-columns: var(--history-room-time-width) minmax(0, 1fr) auto;
    row-gap: 3px;

    &:hover:not(:active) {
      background: transparent;
    }
  }

  .history-room-time {
    font-size: 15px;
    font-weight: 600;
  }

  .history-room-meta {
    grid-column: 2 / -1;
    gap: 0;
  }

  .history-room-host {
    flex-shrink: 1;
    max-width: none;
  }

  .history-room-host ~ .history-room-attendees::before {
    margin-inline: 6px;
    content: '·';
  }

  .history-room-badges {
    grid-area: 1 / 3;
    gap: 5px;
  }

  .history-room-badge-icon {
    width: 18px;
    height: 20px;

    &:hover {
      color: var(--rk-text-secondary);
    }
  }

  .history-room-generating {
    color: var(--rk-brand);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .history-room-generating-ring {
    animation: history-room-spin 1.25s linear infinite;
  }
}

@keyframes history-room-spin {
  to {
    transform: rotate(360deg);
  }
}

@container history-room-group (width < 550px) {
  .history-room-list:not(.is-mobile) {
    .history-room-row {
      --history-room-row-gap: 7px;
    }

    .history-room-badges,
    .history-room-next {
      grid-row: 1;
    }

    .history-room-meta {
      grid-column-end: 5;
      gap: 7px;
    }
  }
}

@container history-room-group (width < 405px) {
  .history-room-list:not(.is-mobile) {
    .history-room-meta {
      flex-wrap: wrap;
      row-gap: 2px;
    }

    .history-room-host {
      flex-basis: 100%;
      max-width: 100%;
      padding: 0;
      line-height: inherit;
      border: 0;
    }

    .history-room-guests {
      max-width: 64%;
    }
  }
}
</style>
