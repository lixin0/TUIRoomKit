import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  FillMode,
  RoomParticipantView,
  VideoStreamType,
} from 'tuikit-atomicx-react/room';
import { IconChevron } from '../../../base/icons';
import { useI18n } from '../../../i18n';
import { fitTileSize } from '../layoutRules';
import { isStreamStopped, useParticipantStreams } from '../useParticipantStreams';
import type { StreamInfo, TileSlotScope } from '../useParticipantStreams';
import './GridLayout.scss';

export interface GridLayoutProps {
  onStreamDoubleClick?: (streamInfo: StreamInfo) => void;
  participantViewUISlot?: (scope: TileSlotScope) => ReactNode;
  className?: string;
  style?: CSSProperties;
}

const MAX_COLUMN = 3;
const MAX_ROW = 3;
const PAGE_SIZE = MAX_COLUMN * MAX_ROW;
const GAP = 8;
const TILE_RATIO = 16 / 9;

export function GridLayout({
  onStreamDoubleClick,
  participantViewUISlot,
  className,
  style,
}: GridLayoutProps) {
  const { t } = useI18n();
  const { participantStreamList } = useParticipantStreams();

  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const pageCount = Math.max(1, Math.ceil(participantStreamList.length / PAGE_SIZE));
  const isPaged = pageCount > 1;
  const currentPageStreamList = participantStreamList.slice(
    currentPageIndex * PAGE_SIZE,
    (currentPageIndex + 1) * PAGE_SIZE,
  );

  /** A page that empties out moves the viewer back to the last page left. */
  useEffect(() => {
    setCurrentPageIndex(index => Math.min(index, pageCount - 1));
  }, [pageCount]);

  const bodyRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const streamCount = participantStreamList.length;

  /** Apply tile dimensions directly to the DOM so ResizeObserver updates land in the
      same frame before paint, avoiding 1-frame lag jitter during sidebar transitions. */
  const applyGridSize = useCallback((width: number, height: number) => {
    const content = contentRef.current;
    if (!content) {
      return;
    }
    const count = Math.max(1, Math.min(streamCount, PAGE_SIZE));
    const columns = Math.min(Math.ceil(Math.sqrt(count)), MAX_COLUMN);
    const rows = Math.min(Math.ceil(count / columns), MAX_ROW);
    const { width: tileWidth, height: tileHeight } = fitTileSize(
      width, height, columns, rows, GAP, TILE_RATIO,
    );
    if (!tileWidth) {
      content.style.removeProperty('--grid-layout-tile-width');
      content.style.removeProperty('--grid-layout-tile-height');
      content.style.removeProperty('width');
      content.style.removeProperty('height');
      return;
    }
    content.style.setProperty('--grid-layout-tile-width', `${tileWidth}px`);
    content.style.setProperty('--grid-layout-tile-height', `${tileHeight}px`);
    content.style.width = `${tileWidth * columns + (columns - 1) * GAP}px`;
    content.style.height = `${tileHeight * rows + (rows - 1) * GAP}px`;
  }, [streamCount]);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (body) {
      applyGridSize(body.clientWidth, body.clientHeight);
    }
  }, [applyGridSize]);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) {
      return undefined;
    }
    const resizeObserver = new ResizeObserver(([entry]) => {
      applyGridSize(entry.contentRect.width, entry.contentRect.height);
    });
    resizeObserver.observe(body);
    return () => resizeObserver.disconnect();
  }, [applyGridSize]);

  return (
    <div className={['grid-layout', className].filter(Boolean).join(' ')} style={style}>
      <div ref={bodyRef} className="grid-layout-body">
        <div
          ref={contentRef}
          className={['grid-layout-content', isPaged ? '' : 'is-center-last'].filter(Boolean).join(' ')}
        >
          {currentPageStreamList.map(streamInfo => (
            <div
              key={`${streamInfo.participant.userID}_${streamInfo.streamType}`}
              className="grid-layout-tile"
              onDoubleClick={() => onStreamDoubleClick?.(streamInfo)}
            >
              <div
                className={[
                  'grid-layout-video',
                  streamInfo.streamType === VideoStreamType.Screen && 'is-screen',
                ].filter(Boolean).join(' ')}
              >
                <RoomParticipantView
                  participant={streamInfo.participant}
                  streamType={streamInfo.streamType}
                  fillMode={FillMode.Fit}
                  renderParticipantView={() => participantViewUISlot?.({
                    ...streamInfo,
                    tileRole: 'thumb',
                    isStreamStopped: isStreamStopped(streamInfo),
                  })}
                />
              </div>
            </div>
          ))}
        </div>

        {isPaged && (
          <div className="grid-layout-pager">
            <button
              className="grid-layout-page-btn"
              type="button"
              aria-label={t('RoomView.PrevPage')}
              disabled={currentPageIndex <= 0}
              onClick={() => setCurrentPageIndex(index => index - 1)}
            >
              <IconChevron className="grid-layout-page-icon is-prev" size={14} />
            </button>
            <button
              className="grid-layout-page-btn"
              type="button"
              aria-label={t('RoomView.NextPage')}
              disabled={currentPageIndex >= pageCount - 1}
              onClick={() => setCurrentPageIndex(index => index + 1)}
            >
              <IconChevron className="grid-layout-page-icon is-next" size={14} />
            </button>
          </div>
        )}
      </div>
      {isPaged && (
        <div className="grid-layout-page-ind">
          {currentPageIndex + 1}
          {' / '}
          {pageCount}
        </div>
      )}
    </div>
  );
}

export default GridLayout;
