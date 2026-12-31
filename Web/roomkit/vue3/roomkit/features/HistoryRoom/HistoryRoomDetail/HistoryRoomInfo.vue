<template>
  <section
    class="history-room-info"
    :class="{ 'is-mobile': mobile, 'is-sheet': sheet, 'is-summary-only': summaryOnly }"
    :aria-label="t('HistoryRoom.Info')"
  >
    <div v-if="showTitle" class="history-room-info-heading">
      <h1>{{ record.roomName }}</h1>
      <span class="history-room-info-tag">{{ t('HistoryRoom.Ended') }}</span>
    </div>
    <dl class="history-room-info-list">
      <div class="history-room-info-row">
        <dt>{{ t('RoomInfo.Host') }}</dt>
        <dd class="history-room-info-host">
          <TUIAvatar
            v-if="record.hostName"
            :size="mobile ? 22 : 24"
            :src="record.hostAvatarUrl"
            :alt="record.hostName"
            :title="record.hostName"
          />
          <span>{{ record.hostName || '—' }}</span>
        </dd>
      </div>
      <div class="history-room-info-row">
        <dt>{{ t('Invitation.Time') }}</dt>
        <dd>
          <span class="history-room-info-date">{{ dateText }}</span>{{ ' ' }}<span>{{ timeRangeText }}</span>
          <span class="history-room-info-duration">· {{ durationText }}</span>
        </dd>
      </div>
      <div class="history-room-info-row">
        <dt>{{ t('Invitation.RoomID') }}</dt>
        <dd>{{ record.roomID }}</dd>
      </div>
      <div class="history-room-info-row">
        <dt>{{ t('Schedule.ShareAttendees') }}</dt>
        <dd v-if="mobile">
          {{ mobileAttendeesText }}
        </dd>
        <dd v-else class="history-room-info-people">
          <span v-if="attendeeNames" class="history-room-info-names">{{ attendeeNames }}</span>
          <span class="history-room-info-count">{{ countLabel }}</span>
        </dd>
      </div>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { TUIAvatar, t, useI18n } from '../../../base';
import {
  formatHistoryRoomDate,
  formatHistoryRoomDuration,
  formatHistoryRoomTimeRange,
  type HistoryRoomRecord,
} from '../useHistoryRoomState';

const props = defineProps<{
  record: HistoryRoomRecord;
  mobile?: boolean;
  showTitle?: boolean;
  sheet?: boolean;
  summaryOnly?: boolean;
}>();

const { language } = useI18n();

const isZh = computed(() => language.value.toLowerCase().startsWith('zh'));
const dateText = computed(() => formatHistoryRoomDate(props.record));
const timeRangeText = computed(() => formatHistoryRoomTimeRange(props.record));
const durationText = computed(() => formatHistoryRoomDuration(props.record));
const attendeeNames = computed(() => props.record.attendees.join(t('Schedule.NameSep')));
const countLabel = computed(() => t(
  props.record.attendees.length && isZh.value ? 'Schedule.MembersMore' : 'HistoryRoom.TotalPeople',
  { count: props.record.totalCount },
));
const mobileAttendeesText = computed(() => (
  [attendeeNames.value, countLabel.value].filter(Boolean).join(' ')
));
</script>

<style scoped lang="scss">
@use '../../../base/styles/mixins' as mixins;
@use '../../Summary/mixin' as *;
@use '../mixin' as *;

.history-room-info {
  @include summary-column(14px);

  min-width: 0;
  padding: 20px 24px;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  line-height: 21px;
  background: var(--rk-bg-surface);
  border-radius: var(--rk-radius-lg);
  container: meeting-info / inline-size;
}

.history-room-info.is-mobile {
  gap: 12px;
  padding: 16px;
}

.history-room-info.is-sheet {
  gap: 14px;
  padding: 12px 20px 32px;
  border-radius: 0;
}

.history-room-info-heading {
  @include summary-row(10px);

  min-width: 0;

  h1 {
    @include mixins.ellipsis;

    margin: 0;
    font-size: 17px;
    font-weight: 600;
    line-height: 24px;
  }
}

.history-room-info-tag {
  @include history-room-status-tag;
}

.history-room-info-list {
  display: grid;
  gap: 12px;
  margin: 0;
  overflow-wrap: anywhere;
}

.history-room-info.is-mobile .history-room-info-list {
  grid-template-columns: fit-content(30%) minmax(0, 1fr);
  gap: 8px 12px;
  line-height: 22px;
}

.history-room-info.is-mobile.is-sheet .history-room-info-list {
  row-gap: 12px;
}

.history-room-info-row {
  display: grid;
  grid-template-columns: 5.5em minmax(0, 1fr);
  column-gap: 12px;
  align-items: center;
  min-height: 24px;

  dt {
    color: var(--rk-text-secondary);
  }

  dd {
    margin: 0;
  }
}

.history-room-info.is-mobile .history-room-info-row {
  display: contents;
}

.history-room-info-host,
.history-room-info-people {
  @include summary-row(8px);

  min-width: 0;
}

.history-room-info-people,
.history-room-info.is-mobile .history-room-info-host {
  gap: 6px;
}

.history-room-info-duration,
.history-room-info-count {
  color: var(--rk-text-secondary);
  white-space: nowrap;
}

.history-room-info-duration {
  margin-inline-start: 4px;
}

.history-room-info.is-mobile .history-room-info-duration {
  color: inherit;
}

.history-room-info-names {
  @include mixins.ellipsis;
}

.history-room-info-count {
  flex: none;
}

@media (width > 880px) {
  .history-room-info.is-summary-only .history-room-info-list {
    gap: 20px;
  }

  .history-room-info.is-summary-only .history-room-info-row:has(.history-room-info-date) {
    align-items: baseline;
  }

  .history-room-info.is-summary-only .history-room-info-date {
    display: block;
    margin-bottom: 4px;
  }
}

@container meeting-info (width < 480px) {
  .history-room-info:not(.is-mobile) .history-room-info-row {
    grid-template-columns: 72px minmax(0, 1fr);
    column-gap: 10px;
  }
}
</style>
