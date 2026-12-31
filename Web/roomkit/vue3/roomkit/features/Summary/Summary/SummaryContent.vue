<template>
  <div class="summary-md" :class="{ 'is-mobile': mobile, 'summary-md-live': inMeeting }">
    <div class="summary-md-body">
      <p v-if="!inMeeting && !summaryBlocks.length" class="summary-content-empty">
        {{ t('Summary.Empty') }}
      </p>
      <template v-else>
        <template v-for="(block, index) in summaryBlocks" :key="index">
          <h4 v-if="block.header && !block.documentTitle && block.headerLevel === 4">
            <template v-for="(segment, segmentIndex) in block.header" :key="segmentIndex">
              <strong v-if="segment.bold">{{ segment.text }}</strong>
              <template v-else>{{ segment.text }}</template>
            </template>
          </h4>
          <h5 v-else-if="block.header && !block.documentTitle && block.headerLevel === 5">
            <template v-for="(segment, segmentIndex) in block.header" :key="segmentIndex">
              <strong v-if="segment.bold">{{ segment.text }}</strong>
              <template v-else>{{ segment.text }}</template>
            </template>
          </h5>
          <h6 v-else-if="block.header && !block.documentTitle && block.headerLevel === 6">
            <template v-for="(segment, segmentIndex) in block.header" :key="segmentIndex">
              <strong v-if="segment.bold">{{ segment.text }}</strong>
              <template v-else>{{ segment.text }}</template>
            </template>
          </h6>
          <ul v-else-if="block.items">
            <li v-for="(item, itemIndex) in block.items" :key="itemIndex">
              <template v-for="(segment, segmentIndex) in item" :key="segmentIndex">
                <strong v-if="segment.bold">{{ segment.text }}</strong>
                <template v-else>{{ segment.text }}</template>
              </template>
            </li>
          </ul>
          <ol v-else-if="block.orderedItems">
            <li v-for="(item, itemIndex) in block.orderedItems" :key="itemIndex">
              <span>
                <template v-for="(segment, segmentIndex) in item" :key="segmentIndex">
                  <strong v-if="segment.bold">{{ segment.text }}</strong>
                  <template v-else>{{ segment.text }}</template>
                </template>
              </span>
            </li>
          </ol>
          <p v-else-if="block.paragraph">
            <template v-for="(segment, segmentIndex) in block.paragraph" :key="segmentIndex">
              <strong v-if="segment.bold">{{ segment.text }}</strong>
              <template v-else>{{ segment.text }}</template>
            </template>
          </p>
        </template>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t } from '../../../base';
import { parseSummaryMarkdown } from '../parseSummaryMarkdown';
import { useSummaryState } from '../useSummaryState';

const props = defineProps<{
  inMeeting?: boolean;
  mobile?: boolean;
  content?: string;
}>();

const { summary } = useSummaryState();
const summaryBlocks = computed(() => parseSummaryMarkdown(props.content ?? summary.value.content));
</script>

<style scoped lang="scss">
@use '../mixin' as *;

.summary-md {
  padding-top: 20px;
  font-size: 15px;
  line-height: 1.75;
  word-break: break-word;
}

.summary-md.is-mobile {
  padding-top: 16px;
  font-size: 14px;
}

.summary-md-live {
  padding-top: 0;
  font-size: var(--rk-fs-md);
  line-height: 1.72;
}

.summary-md-body {
  > :first-child {
    margin-top: 0;
  }

  h4,
  h5,
  h6,
  strong {
    font-weight: 600;
  }

  h4,
  h5 {
    letter-spacing: -0.01em;
  }

  h4 {
    @include summary-row(10px);

    margin: 36px 0 12px;
    font-size: var(--rk-fs-lg);
    line-height: 24px;

    &::before {
      @include summary-accent-bar(14px);

      content: '';
      background: var(--rk-brand);
    }
  }

  h5 {
    margin: 20px 0 10px;
    font-size: 15px;
  }

  h6 {
    margin: 14px 0 4px;
    font-size: var(--rk-fs-md);
    color: var(--rk-text-secondary);
  }

  p,
  ul,
  ol {
    margin: 0 0 10px;
  }

  ul,
  ol {
    padding: 0;
    list-style: none;
  }

  ul li {
    position: relative;
    padding: 4px 0 4px 18px;

    &::before {
      @include summary-bullet-dot;

      position: absolute;
      top: calc(4px + 0.875em - 2.5px);
      left: 4px;
      content: '';
      background: var(--rk-text-tertiary);
    }
  }

  ol {
    counter-reset: summary-ol;

    li {
      display: flex;
      gap: 10px;
      padding: 8px 0;
      counter-increment: summary-ol;

      + li {
        border-top: 1px solid var(--rk-border-subtle);
      }

      &::before {
        @include summary-centered-box(20px);

        margin-top: 2px;
        font-size: var(--rk-fs-xs);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        line-height: 1;
        color: var(--rk-bg-surface);
        content: counter(summary-ol);
        background: var(--rk-text-primary);
      }
    }
  }
}

.summary-md-live .summary-md-body {
  h4 {
    gap: 8px;
    margin: 22px 0 8px;
    line-height: 20px;

    &::before {
      height: 16px;
    }
  }

  h5 {
    margin: 14px 0 8px;
    font-size: inherit;
  }

  h6 {
    margin: 10px 0 4px;
    font-size: var(--rk-fs-sm);
  }

  p,
  ul,
  ol {
    margin-bottom: 8px;
  }

  ul li {
    padding: 3px 0 3px 16px;

    &::before {
      top: calc(3px + 0.86em - 2.5px);
      left: 3px;
    }
  }
}

.summary-content-empty {
  margin: 0;
  color: var(--rk-text-tertiary);
}
</style>
