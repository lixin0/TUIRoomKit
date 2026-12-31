import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { useI18n } from '../../base';

/**
 * Collapses the topbar recording, summary, and transcription status buttons into
 * equal-width icons together whenever the row runs out of room, and restores
 * all labels together as soon as space returns.
 */
export function useStatusOverflow(
  getRow: () => HTMLElement | null,
  getRight?: () => HTMLElement | null,
): Ref<boolean> {
  const compact = ref(false);
  const { language } = useI18n();

  let frame = 0;
  let resizeObserver: ResizeObserver | null = null;
  let mutationObserver: MutationObserver | null = null;

  function layout() {
    frame = 0;
    const row = getRow();
    if (!row || !row.clientWidth) {
      return;
    }
    const chips = Array.from(row.querySelectorAll<HTMLElement>('[data-status-chip]'));
    if (!chips.length) {
      compact.value = false;
      return;
    }

    // Measure natural expanded width before deciding whether the whole group fits.
    const compacted: HTMLElement[] = [];
    for (const chip of chips) {
      if (chip.classList.contains('is-compact')) {
        chip.classList.remove('is-compact');
        compacted.push(chip);
      }
    }

    const bounds = row.getBoundingClientRect();
    const right = getRight?.() ?? null;
    let nextCompact: boolean;
    if (right) {
      const tools = right.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(row).columnGap) || 12;
      const between = Math.max(tools.left - bounds.right, bounds.left - tools.right);
      nextCompact = between < gap || chips.some(el => el.getBoundingClientRect().right > bounds.right + 0.5);
    } else {
      nextCompact = chips.some((el) => {
        const rect = el.getBoundingClientRect();
        return rect.left < bounds.left - 0.5 || rect.right > bounds.right + 0.5;
      });
    }

    for (const chip of compacted) {
      chip.classList.add('is-compact');
    }
    compact.value = nextCompact;
  }

  function schedule() {
    if (typeof requestAnimationFrame !== 'function') {
      layout();
      return;
    }
    if (!frame) {
      frame = requestAnimationFrame(layout);
    }
  }

  function observeChildren(row: HTMLElement) {
    if (!resizeObserver) {
      return;
    }
    resizeObserver.disconnect();
    const targets = [row.parentElement, row, getRight?.() ?? null, ...Array.from(row.children)];
    for (const el of targets) {
      if (el instanceof Element) {
        resizeObserver.observe(el);
      }
    }
  }

  function cleanup() {
    if (frame && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    resizeObserver?.disconnect();
    resizeObserver = null;
    mutationObserver?.disconnect();
    mutationObserver = null;
  }

  watch(
    [getRow, () => getRight?.() ?? null],
    ([row]) => {
      cleanup();
      if (!row) {
        return;
      }
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(schedule);
        observeChildren(row);
      }
      if (typeof MutationObserver !== 'undefined') {
        mutationObserver = new MutationObserver(() => {
          observeChildren(row);
          schedule();
        });
        mutationObserver.observe(row, { childList: true });
      }
      schedule();
    },
    { immediate: true, flush: 'post' },
  );

  watch(language, async () => {
    await nextTick();
    schedule();
  });

  onBeforeUnmount(cleanup);

  return compact;
}
