<template>
  <div class="quality-monitor" :class="{ 'is-mobile': mobile }" :lang="language">
    <div class="stats-panel">
      <section>
        <div class="stats-heading">
          <IconNet />
          {{ t('QualityMonitor.Network') }}
          <span v-if="network.status" class="stats-status" :class="network.status.level">
            {{ t(MONITOR_STATUS_LABELS[network.status.level]) }}
          </span>
        </div>
        <div class="stats-grid network-grid">
          <div class="stats-tile">
            {{ t('Network.Latency') }}
            <div class="stats-value" :class="network.delayTone">
              {{ network.delay ?? '--' }}<small v-if="network.delay != null">ms</small>
            </div>
          </div>
          <div class="stats-tile">
            {{ t('Network.Loss') }}
            <div class="stats-value stats-loss">
              <span v-for="item in network.loss" :key="item.direction" :class="item.tone">
                <span :class="item.direction">{{ item.direction === 'up' ? '↑' : '↓' }}</span>{{ item.value == null ? '--' : item.value + '%' }}
              </span>
            </div>
          </div>
          <div v-for="item in network.usage" :key="item.label" class="stats-tile">
            {{ t(item.label) }}
            <div class="stats-value">
              {{ item.value ?? '--' }}<small v-if="item.value != null">{{ item.unit }}</small>
            </div>
          </div>
        </div>
      </section>
      <section>
        <div class="stats-heading">
          <IconMic />
          {{ t('Settings.TabAudio') }}
        </div>
        <div class="stats-grid">
          <div v-for="item in audio" :key="item.label" class="stats-tile">
            {{ t(item.label) }}
            <div class="stats-value">
              <span :class="item.direction">{{ item.direction === 'up' ? '↑' : '↓' }}</span>
              {{ item.value ?? '--' }}<small v-if="item.value != null">{{ item.unit }}</small>
            </div>
          </div>
        </div>
      </section>
      <section v-for="(table, index) in tables" :key="table.title">
        <div class="stats-heading">
          <component :is="index === 0 ? IconCam : IconShare" />
          {{ t(table.title) }}
        </div>
        <table :aria-label="t(table.title)">
          <thead>
            <tr>
              <th />
              <th>{{ t('Settings.Resolution') }}</th>
              <th>{{ t('QualityMonitor.FrameRate') }}</th>
              <th>{{ t('QualityMonitor.Bitrate') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in table.rows" :key="row.label">
              <td><span :class="row.direction">{{ row.direction === 'up' ? '↑' : '↓' }}</span>{{ t(row.label) }}</td>
              <td :class="{ muted: !row.resolution }">
                {{ row.resolution ?? '--' }}
              </td>
              <td :class="row.fps == null ? 'muted' : row.fpsTone">
                <span v-if="row.fps != null" class="stats-num stats-fps">{{ `${row.fps} fps` }}</span>
                <template v-else>--</template>
              </td>
              <td :class="{ muted: row.kbps == null }">
                <span v-if="row.kbps != null" class="stats-num stats-bitrate">{{ bitrateText(row.kbps) }}</span>
                <template v-else>--</template>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { IconCam, IconMic, IconNet, IconShare, t, useI18n } from '../../../base';
import { formatBitrate, MONITOR_STATUS_LABELS, useQualityMonitor } from '../../RoomInfo/useQualityMonitor';

defineProps<{ mobile?: boolean }>();
const { language } = useI18n();
const { network, audio, tables } = useQualityMonitor();

function bitrateText(kbps?: number) {
  const { value, unit } = formatBitrate(kbps);
  return value == null ? '--' : `${value} ${unit}`;
}
</script>

<style scoped lang="scss">
.quality-monitor {
  display: flex;
  flex-direction: column;
  container: pc-stats / inline-size;
  font-size: var(--rk-fs-sm);
  font-variant-numeric: tabular-nums;
  line-height: 18px;
  color: var(--rk-text-primary);
}

.quality-monitor.is-mobile {
  flex: 1;
  container: monitor / size;
}

.stats-panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

section {
  min-width: 0;
  container-type: inline-size;
}

.stats-heading {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 24px;
  margin-bottom: 8px;
  font-size: var(--rk-fs-md);
  font-weight: 600;
}

.stats-heading > .rk-icon {
  color: var(--rk-text-secondary);
}

.stats-status {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  margin-left: auto;
  font-size: var(--rk-fs-sm);
  line-height: 1;
  color: var(--rk-success);
  white-space: nowrap;
  background: color-mix(in srgb, currentcolor 14%, transparent);
  border-radius: var(--rk-radius-pill);
}

.stats-status::before {
  width: 6px;
  height: 6px;
  content: '';
  background: currentcolor;
  border-radius: 50%;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.stats-tile {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  color: var(--rk-text-tertiary);
  white-space: nowrap;
  background: var(--rk-bg-inset);
  border-radius: var(--rk-radius-md);
}

.stats-value {
  font-size: var(--rk-fs-xl);
  font-weight: 600;
  line-height: 1.25;
  color: var(--rk-text-primary);
}

.stats-value small {
  margin-left: 2px;
  font-size: var(--rk-fs-sm);
  font-weight: 400;
  color: var(--rk-text-tertiary);
}

.stats-loss {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
}

.stats-loss > span:first-child {
  min-width: 6.5ch;
}

.up, .down {
  margin-right: 2px;
  font-weight: 600;
}

.up {
  color: var(--rk-brand);
}

.down {
  color: var(--rk-warning);
}

table {
  width: 100%;
  font: inherit;
  font-variant-numeric: tabular-nums;
  color: var(--rk-text-primary);
  border-spacing: 0;
  border-collapse: separate;
  background: var(--rk-bg-inset);
  border-radius: var(--rk-radius-md);
}

th, td {
  padding: 6px 14px;
  text-align: center;
}

th {
  font-weight: 400;
  color: var(--rk-text-tertiary);
}

th:first-child, td:first-child {
  color: var(--rk-text-secondary);
  text-align: left;
}

tbody tr:last-child td {
  padding-bottom: 8px;
}

.muted {
  color: var(--rk-text-tertiary);
}

.warn, .fluctuation {
  color: var(--rk-warning);
}

.bad, .lag, .disconnected {
  color: var(--rk-danger);
}

.is-mobile .stats-heading {
  padding: 0 4px;
  font-size: 14px;
}

.is-mobile .stats-tile,
.is-mobile table {
  background: var(--rk-bg-surface);
  border-radius: var(--rk-radius-lg);
}

.is-mobile .stats-loss {
  font-size: var(--rk-fs-md);
  line-height: 1.6;
}

.is-mobile .stats-loss > span:first-child {
  min-width: 5ch;
}

.is-mobile table {
  padding: 2px 12px;
  font-size: 12px;
  overflow-wrap: anywhere;
  table-layout: fixed;
  border-spacing: 0 4px;
}

.is-mobile :is(th, td) {
  padding: 2px 0;
}

.is-mobile th:first-child {
  width: 29%;
}

.is-mobile th:nth-child(2) {
  width: 23%;
}

.is-mobile th:nth-child(3) {
  width: 21%;
}

@container monitor (width < 440px) {
  th, td {
    padding-inline: 4px;
  }
}

@container (width < 360px) {
  .is-mobile table {
    padding-inline: 4px;
  }

  .stats-tile {
    padding-inline: 8px;
  }

  .stats-loss {
    column-gap: 4px;
  }
}

@container (width < 320px) {
  table, .is-mobile table {
    font-size: clamp(10px, 3.8cqi, 11px);
    letter-spacing: -0.2px;
  }

  th, td {
    padding-inline: 1px;
  }
}

@container (width < 215px) {
  .stats-heading {
    gap: 4px;
  }

  .stats-status {
    padding-inline: 6px;
  }
}

@container monitor (height < 600px) {
  .is-mobile .stats-panel {
    gap: 12px;
  }

  .is-mobile .stats-heading {
    min-height: 20px;
    margin-bottom: 6px;
  }

  .is-mobile .stats-status {
    height: 20px;
  }

  .is-mobile .stats-tile {
    gap: 2px;
    padding: 6px 8px;
  }

  .is-mobile .stats-value {
    font-size: var(--rk-fs-md);
    line-height: 20px;
  }
}

@container monitor (width < 320px) {
  .is-mobile .stats-loss {
    font-size: var(--rk-fs-sm);
  }
}

@container monitor (height >= 520px) and (width >= 480px) {
  .is-mobile .network-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@container monitor (height < 520px) and (width >= 470px) {
  .is-mobile .stats-panel {
    grid-template-rows: auto auto;
    grid-template-columns: 42fr 58fr;
    grid-auto-flow: column;
  }

  .is-mobile .stats-tile {
    padding-inline: 5px;
  }

  .is-mobile .stats-value {
    font-size: var(--rk-fs-sm);
  }
}

@container monitor ((height < 540px) and (width < 470px)) or (height < 285px) {
  .is-mobile .stats-panel {
    gap: 8px;
  }

  .is-mobile .stats-heading {
    margin-bottom: 4px;
  }

  .is-mobile .stats-tile {
    gap: 0;
    padding-block: 2px;
  }

  .is-mobile table {
    padding-block: 0;
    line-height: 16px;
    border-spacing: 0 2px;
  }

  .is-mobile :is(th, td) {
    padding-block: 0;
  }
}

.quality-monitor:not(.is-mobile) table {
  table-layout: fixed;
}

.quality-monitor:not(.is-mobile) th {
  box-sizing: border-box;
}

.quality-monitor:not(.is-mobile) th:first-child {
  width: 64px;
}

.quality-monitor:not(.is-mobile) td:first-child {
  white-space: nowrap;
}

.quality-monitor:not(.is-mobile) .stats-num {
  display: inline-block;
  text-align: center;
  white-space: nowrap;
}

.quality-monitor:not(.is-mobile) .stats-fps {
  min-width: 8ch;
}

.quality-monitor:not(.is-mobile) .stats-bitrate {
  min-width: 12ch;
}

.quality-monitor:not(.is-mobile, :lang(zh)) th:first-child {
  width: 96px;
}

@container pc-stats (width >= 512px) {
  .quality-monitor:not(.is-mobile) th:nth-child(2) {
    width: 174px;
  }

  .quality-monitor:not(.is-mobile) th:nth-child(3) {
    width: 112px;
  }

  .quality-monitor:not(.is-mobile) th:nth-child(4) {
    width: 162px;
  }

  .quality-monitor:not(.is-mobile, :lang(zh)) th:nth-child(2) {
    width: 158px;
  }

  .quality-monitor:not(.is-mobile, :lang(zh)) th:nth-child(4) {
    width: 146px;
  }
}

@container pc-stats (width < 512px) {
  .quality-monitor:not(.is-mobile) :is(th, td) {
    padding-inline: 6px;
  }

  .quality-monitor:not(.is-mobile) th:nth-child(3) {
    width: 80px;
  }
}
</style>
