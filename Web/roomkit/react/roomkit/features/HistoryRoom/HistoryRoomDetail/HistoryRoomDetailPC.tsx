import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { IconArrowRight, IconClose } from '../../../base';
import { useModality, useOverlay } from '../../../base/headless';
import { useI18n } from '../../../i18n';
import { useHistoryRoomDetail } from '../useHistoryRoomState';
import HistoryRoomInfo from './HistoryRoomInfo';
import HistoryRoomSummary from './HistoryRoomSummary';
import './HistoryRoomDetailPC.scss';

export interface HistoryRoomDetailPCProps {
  recordId: string;
  onClose?: () => void;
}

export function HistoryRoomDetailPC(props: HistoryRoomDetailPCProps) {
  const { recordId, onClose } = props;
  const { t } = useI18n();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const record = useHistoryRoomDetail(recordId);
  const isOpen = Boolean(record);
  const isCompact = record?.summaryStatus === 'none';

  const { host, zIndex, ctx } = useOverlay({
    lane: 'dialog',
    open: isOpen,
    closeOnOutside: false,
    closeOnEsc: true,
    modal: true,
    onClose: () => onClose?.(),
  }, [panelRef]);

  useModality(isOpen, panelRef, ctx?.root);

  if (!host || !record) {
    return null;
  }

  return createPortal(
    <div
      className={['history-room-detail-layer', isCompact ? 'is-compact' : ''].filter(Boolean).join(' ')}
      style={{ zIndex }}
      onClick={(event) => {
        if (event.target === event.currentTarget && isCompact) {
          onClose?.();
        }
      }}
    >
      <div
        ref={panelRef}
        className={[
          'history-room-detail',
          isCompact ? 'is-compact' : '',
          !isCompact ? 'is-summary-only' : '',
        ].filter(Boolean).join(' ')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="history-room-detail-header">
          <div
            className="history-room-detail-back"
            role="button"
            tabIndex={0}
            aria-label={t(isCompact ? 'HistoryRoom.Close' : 'Schedule.Back')}
            onClick={() => onClose?.()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClose?.();
              }
            }}
          >
            {isCompact
              ? <IconClose size={18} />
              : <IconArrowRight className="history-room-detail-back-icon" size={16} />}
          </div>
          <div className="history-room-detail-heading">
            <h1 id={titleId} title={record.roomName}>
              {record.roomName}
            </h1>
            <span className="history-room-detail-tag">{t('HistoryRoom.Ended')}</span>
          </div>
        </header>

        <div className="history-room-detail-layout">
          <div className="history-room-detail-left">
            <HistoryRoomInfo record={record} summaryOnly={!isCompact} />
          </div>
          {!isCompact ? (
            <HistoryRoomSummary
              className="history-room-detail-right"
              record={record}
              content={record.summaryContent ?? ''}
            />
          ) : null}
        </div>
      </div>
    </div>,
    host,
  );
}

export default HistoryRoomDetailPC;
