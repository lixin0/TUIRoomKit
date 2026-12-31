import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { TUITooltip } from '../../base';
import './TopbarStatusButton.scss';

export interface TopbarStatusButtonProps {
  label: string;
  tooltip?: string;
  tone?: 'brand' | 'danger';
  mobile?: boolean;
  compact?: boolean;
  clickable?: boolean;
  shortLabel?: boolean;
  iconSlot?: ReactNode;
  onClick?: () => void;
}

export function TopbarStatusButton(props: TopbarStatusButtonProps) {
  const {
    label,
    tooltip = '',
    tone = 'brand',
    mobile = false,
    compact = false,
    clickable = true,
    shortLabel = false,
    iconSlot,
    onClick,
  } = props;
  const indicatorRef = useRef<HTMLSpanElement | null>(null);

  // Align pulse to the document timeline so recording, summary, and transcription buttons breathe in phase.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      for (const animation of indicatorRef.current?.getAnimations?.() ?? []) {
        animation.startTime = 0;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <TUITooltip content={tooltip} placement="bottom" disabled={!tooltip || mobile}>
      <div
        data-status-chip=""
        className={[
          'topbar-status-button',
          mobile ? 'is-mobile' : '',
          compact ? 'is-compact' : '',
          tone === 'danger' ? 'is-danger' : '',
          clickable ? 'is-clickable' : '',
          iconSlot ? '' : 'is-dot',
          shortLabel ? 'is-short-label' : '',
        ].filter(Boolean).join(' ')}
        onClick={() => {
          if (clickable) {
            onClick?.();
          }
        }}
      >
        <span ref={indicatorRef} className="topbar-status-button-indicator">
          {iconSlot ?? <span className="topbar-status-button-dot" />}
        </span>
        <span className="topbar-status-button-label">{label}</span>
      </div>
    </TUITooltip>
  );
}

export default TopbarStatusButton;
