import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';

/**
 * Collapses the topbar recording, summary, and transcription status buttons into
 * equal-width icons together whenever the row runs out of room, and restores
 * all labels together as soon as space returns.
 */
export function useStatusOverflow(
  getRow: () => HTMLElement | null,
  getRight?: () => HTMLElement | null,
): boolean {
  const [compact, setCompact] = useState(false);
  const { language } = useI18n();
  const getRowRef = useRef(getRow);
  const getRightRef = useRef(getRight);
  getRowRef.current = getRow;
  getRightRef.current = getRight;

  useEffect(() => {
    let frame = 0;
    let resizeObserver: ResizeObserver | null = null;
    let mutationObserver: MutationObserver | null = null;

    function layout() {
      frame = 0;
      const row = getRowRef.current();
      if (!row || !row.clientWidth) {
        return;
      }
      const chips = Array.from(row.querySelectorAll<HTMLElement>('[data-status-chip]'));
      if (!chips.length) {
        setCompact(false);
        return;
      }

      const compacted: HTMLElement[] = [];
      for (const chip of chips) {
        if (chip.classList.contains('is-compact')) {
          chip.classList.remove('is-compact');
          compacted.push(chip);
        }
      }

      const bounds = row.getBoundingClientRect();
      const right = getRightRef.current?.() ?? null;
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
      setCompact(nextCompact);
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
      const targets = [row.parentElement, row, getRightRef.current?.() ?? null, ...Array.from(row.children)];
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

    const row = getRowRef.current();
    cleanup();
    if (!row) {
      return cleanup;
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
    return cleanup;
  }, [language]);

  return compact;
}
