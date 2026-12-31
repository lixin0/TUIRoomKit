import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { IconChevron, TUIPopup } from '../../../base';
import { useI18n } from '../../../i18n';
import { useHistoryRoomDetail } from '../useHistoryRoomState';
import type { HistoryRoomRecord } from '../useHistoryRoomState';
import HistoryRoomList from '../HistoryRoomList/HistoryRoomList';
import HistoryRoomInfo from './HistoryRoomInfo';
import HistoryRoomSummary from './HistoryRoomSummary';
import './HistoryRoomDetailMobile.scss';

export interface HistoryRoomDetailMobileProps {
  open: boolean;
  onUpdateOpen?: (open: boolean) => void;
}

export interface HistoryRoomDetailMobileHandle {
  openDetail: (recordId: string) => void;
  close: () => void;
  isActive: boolean;
}

export const HistoryRoomDetailMobile = forwardRef<HistoryRoomDetailMobileHandle, HistoryRoomDetailMobileProps>(
  function HistoryRoomDetailMobile(props, ref) {
    const { open, onUpdateOpen } = props;
    const { t } = useI18n();
    const indexRef = useRef<HTMLElement | null>(null);
    const detailRef = useRef<HTMLElement | null>(null);
    const contentRef = useRef<HTMLDivElement | null>(null);
    const [selectedRecordId, setSelectedRecordId] = useState('');
    const [directDetail, setDirectDetail] = useState(false);
    const selectedRecord = useHistoryRoomDetail(selectedRecordId);
    const isInfoOnly = selectedRecord?.summaryStatus === 'none';
    const sheetOpen = open && !directDetail && Boolean(selectedRecord) && Boolean(isInfoOnly);
    const detailPageOpen = (open || directDetail)
      && Boolean(selectedRecord)
      && (!isInfoOnly || directDetail);

    function focusDetail() {
      requestAnimationFrame(() => {
        if (contentRef.current) {
          contentRef.current.scrollTop = 0;
        }
        detailRef.current?.focus({ preventScroll: true });
      });
    }

    function selectRecord(record: HistoryRoomRecord) {
      setDirectDetail(false);
      setSelectedRecordId(record.id);
      if (record.summaryStatus !== 'none') {
        focusDetail();
      }
    }

    function openDetail(recordId: string) {
      if (!recordId) {
        return;
      }
      setDirectDetail(!open);
      setSelectedRecordId(recordId);
      focusDetail();
    }

    function closeDetail() {
      setSelectedRecordId('');
      if (directDetail) {
        setDirectDetail(false);
        return;
      }
      requestAnimationFrame(() => {
        indexRef.current?.focus({ preventScroll: true });
      });
    }

    function closeAll() {
      setDirectDetail(false);
      setSelectedRecordId('');
      onUpdateOpen?.(false);
    }

    useImperativeHandle(ref, () => ({
      openDetail,
      close: closeAll,
      isActive: open || detailPageOpen,
    }));

    useEffect(() => {
      if (!open) {
        if (!directDetail) {
          setSelectedRecordId('');
        }
        return;
      }
      setDirectDetail(false);
      requestAnimationFrame(() => {
        indexRef.current?.focus({ preventScroll: true });
      });
    }, [open]);

    useEffect(() => {
      function onKeydown(event: KeyboardEvent) {
        if (event.key !== 'Escape' || event.defaultPrevented || sheetOpen) {
          return;
        }
        if (detailPageOpen) {
          closeDetail();
        } else if (open) {
          closeAll();
        }
      }
      document.addEventListener('keydown', onKeydown);
      return () => {
        document.removeEventListener('keydown', onKeydown);
      };
    });

    return (
      <>
        {open ? (
          <section
            ref={indexRef}
            className="history-room-page"
            tabIndex={-1}
            {...{ inert: detailPageOpen ? '' : undefined }}
            aria-label={t('HistoryRoom.Title')}
          >
            <header className="history-room-page-header">
              <div
                className="history-room-page-back"
                role="button"
                tabIndex={0}
                aria-label={t('Schedule.Back')}
                onClick={closeAll}
              >
                <IconChevron className="history-room-page-back-icon" size={22} />
              </div>
              <strong className="history-room-page-title">{t('HistoryRoom.Title')}</strong>
            </header>
            <div className="history-room-page-body">
              <HistoryRoomList mobile onSelect={selectRecord} />
            </div>
          </section>
        ) : null}

        {detailPageOpen && selectedRecord ? (
          <section
            ref={detailRef}
            className="history-room-page history-room-detail"
            tabIndex={-1}
            aria-label={t('Schedule.ShareTitleDetail')}
          >
            <header className="history-room-page-header">
              <div
                className="history-room-page-back"
                role="button"
                tabIndex={0}
                aria-label={t('Schedule.Back')}
                onClick={closeDetail}
              >
                <IconChevron className="history-room-page-back-icon" size={22} />
              </div>
              <strong className="history-room-page-title">{t('Schedule.ShareTitleDetail')}</strong>
            </header>
            <div ref={contentRef} className="history-room-content">
              <HistoryRoomInfo record={selectedRecord} mobile showTitle />
              {selectedRecord.summaryStatus !== 'none' ? (
                <HistoryRoomSummary
                  record={selectedRecord}
                  content={selectedRecord.summaryContent ?? ''}
                  mobile
                />
              ) : null}
            </div>
          </section>
        ) : null}

        <TUIPopup
          open={sheetOpen}
          height="auto"
          headerSlot={(
            <>
              <span className="history-room-sheet-title">{t('Schedule.ShareTitleDetail')}</span>
              <div
                className="history-room-sheet-close"
                role="button"
                tabIndex={0}
                onClick={closeDetail}
              >
                {t('HistoryRoom.Close')}
              </div>
            </>
          )}
          onUpdateOpen={(nextOpen) => {
            if (!nextOpen) {
              closeDetail();
            }
          }}
        >
          {selectedRecord ? (
            <div className="history-room-sheet-body">
              <HistoryRoomInfo record={selectedRecord} mobile showTitle sheet />
            </div>
          ) : null}
        </TUIPopup>
      </>
    );
  },
);

export default HistoryRoomDetailMobile;
