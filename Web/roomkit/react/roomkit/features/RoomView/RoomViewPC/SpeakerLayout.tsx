import { useEffect, useState } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode, TransitionEvent as ReactTransitionEvent } from 'react';
import {
  FillMode,
  RoomParticipantView,
  VideoStreamType,
} from 'tuikit-atomicx-react/room';
import { IconCollapse } from '../../../base';
import { RoomLayoutTemplate } from '../layoutRules';
import { isStreamStopped, useParticipantStreams } from '../useParticipantStreams';
import type { StreamInfo, TileSlotScope } from '../useParticipantStreams';
import './SpeakerLayout.scss';

export interface SpeakerLayoutProps {
  layoutTemplate: RoomLayoutTemplate;
  /** The stage picture; the first stream in display order when omitted. */
  stageStream?: StreamInfo | null;
  onStreamDoubleClick?: (streamInfo: StreamInfo) => void;
  participantViewUISlot?: (scope: TileSlotScope) => ReactNode;
  className?: string;
  style?: CSSProperties;
}

function videoClassName(streamInfo: StreamInfo) {
  return [
    'speaker-layout-video',
    streamInfo.streamType === VideoStreamType.Screen && 'is-screen',
  ].filter(Boolean).join(' ');
}

const STRIP_UNMOUNT_FALLBACK_MS = 320;

export function SpeakerLayout({
  layoutTemplate,
  stageStream,
  onStreamDoubleClick,
  participantViewUISlot,
  className,
  style,
}: SpeakerLayoutProps) {
  const { cameraStreamList, screenStream, participantStreamList } = useParticipantStreams();
  /** Collapsing the member strip is this layout's own display state. */
  const [stripCollapsed, setStripCollapsed] = useState(false);
  /** Unmount sidebar video tiles once the collapse transition finishes so hidden streams
      release their SDK view bindings instead of decoding off-screen. */
  const [stripMounted, setStripMounted] = useState(true);

  const mainStream = stageStream ?? participantStreamList[0] ?? null;
  const isSidebar = layoutTemplate !== RoomLayoutTemplate.CinemaLayout;

  useEffect(() => {
    if (!isSidebar || !stripCollapsed) {
      setStripMounted(true);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setStripMounted(false);
    }, STRIP_UNMOUNT_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [isSidebar, stripCollapsed]);

  function handleStripTransitionEnd(event: ReactTransitionEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && event.propertyName === 'width' && isSidebar && stripCollapsed) {
      setStripMounted(false);
    }
  }

  /** The share sits in the strip unless it holds the stage; every camera tile stays in the
      strip, matching AtomicX SpeakerLayout. */
  const stripStreamList = screenStream && mainStream?.streamType !== VideoStreamType.Screen
    ? [screenStream, ...cameraStreamList]
    : cameraStreamList;

  function toggleStrip() {
    setStripCollapsed(previous => !previous);
  }

  function handleStripDoubleClick(streamInfo: StreamInfo, event: ReactMouseEvent) {
    // Capture runs before a covering whiteboard can stop the click. The more chip
    // still opts out, so opening that menu does not also swap the stage.
    if ((event.target as Element).closest('.participant-view-overlay-more')) {
      return;
    }
    onStreamDoubleClick?.(streamInfo);
  }

  return (
    <div
      className={[
        'speaker-layout',
        isSidebar ? 'is-sidebar' : 'is-cinema',
        isSidebar && stripCollapsed ? 'is-strip-collapsed' : '',
        className,
      ].filter(Boolean).join(' ')}
      style={style}
    >
      {mainStream && (
        <div className="speaker-layout-main">
          <div className="speaker-layout-tile speaker-layout-tile-main">
            <div className={videoClassName(mainStream)}>
              <RoomParticipantView
                participant={mainStream.participant}
                streamType={mainStream.streamType}
                fillMode={FillMode.Fit}
                renderParticipantView={() => participantViewUISlot?.({
                  ...mainStream,
                  tileRole: 'stage',
                  isStreamStopped: isStreamStopped(mainStream),
                })}
              />
            </div>
            {/* Only the right-column strip can be collapsed, and only when it holds tiles. */}
            {isSidebar && stripStreamList.length > 0 && (
              <button type="button" className="speaker-strip-rail" onClick={toggleStrip}>
                <span className="speaker-strip-rail-knob">
                  <IconCollapse className="speaker-strip-rail-icon" size={16} />
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="speaker-layout-list" onTransitionEnd={handleStripTransitionEnd}>
        {(!isSidebar || stripMounted) && (
          <div className="speaker-layout-list-content">
            {stripStreamList.map(streamInfo => (
              <div
                key={`${streamInfo.participant.userID}_${streamInfo.streamType}`}
                className="speaker-layout-tile"
                onDoubleClickCapture={event => handleStripDoubleClick(streamInfo, event)}
              >
                <div className={videoClassName(streamInfo)}>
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
        )}
      </div>
    </div>
  );
}

export default SpeakerLayout;
