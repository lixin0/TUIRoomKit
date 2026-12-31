import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import {
  RoomParticipantEvent,
  RoomType,
  VideoStreamType,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-react/room';
import type { RoomUser } from 'tuikit-atomicx-react/room';
import { TUIToast } from '../../../../base';
import { t } from '../../../../i18n';
import { RoomLayoutTemplate } from '../../../../features/RoomView/layoutRules';
import { useShareParticipants, useWhiteboardState } from '../../../../features';
import type { StreamInfo } from '../../../../features';

interface LayoutSnapshot {
  layoutTemplate: RoomLayoutTemplate;
  /** The stream a double-click put on the speaker stage; resolved against live state on read. */
  selectedStream: { userID: string; streamType: VideoStreamType } | null;
  /** Whose camera holds the stage when nothing is picked; kept until that person leaves. */
  defaultStageUserId: string;
}

let state: LayoutSnapshot = {
  layoutTemplate: RoomLayoutTemplate.GridLayout,
  selectedStream: null,
  defaultStageUserId: '',
};
const listeners = new Set<() => void>();

function patch(next: Partial<LayoutSnapshot>): void {
  const changed = (Object.keys(next) as Array<keyof LayoutSnapshot>).some(key => next[key] !== state[key]);
  if (!changed) {
    return;
  }
  state = { ...state, ...next };
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): LayoutSnapshot {
  return state;
}

function isSpeakerTemplate(template: RoomLayoutTemplate): boolean {
  return template === RoomLayoutTemplate.SidebarLayout || template === RoomLayoutTemplate.CinemaLayout;
}

/**
 * The conference stage: which template it uses, whether it may change, and what it puts on stage.
 *
 * Conference/index calls this hook while RoomKit is still mounting the entry overlay, so
 * every rule waits for a roomID before acting on participant state.
 */
export function useRoomLayoutState(isStageInPip = false) {
  const { currentRoom } = useRoomStore();
  const roomID = currentRoom?.roomID;
  const roomType = currentRoom?.roomType;
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const { participantListWithVideo, subscribeEvent, unsubscribeEvent } = useRoomParticipantStore();
  const { localParticipant, participantList, participantWithScreen } = useShareParticipants();
  const { isSessionActive, setInteractive } = useWhiteboardState();

  useEffect(() => {
    if (!roomID) {
      patch({ selectedStream: null, defaultStageUserId: '' });
    }
  }, [roomID]);

  /* Default stage: the first camera on, else self. Cameras turning on or off do not move
     it; only its owner leaving lets the next pick in. */
  useEffect(() => {
    if (!roomID) {
      return;
    }
    const holderId = state.defaultStageUserId;
    if (holderId && participantList.some(item => item.userID === holderId)) {
      return;
    }
    patch({ defaultStageUserId: (participantListWithVideo[0] ?? localParticipant)?.userID ?? '' });
  }, [roomID, participantList, participantListWithVideo, localParticipant]);

  /* Template: standard rooms switch to the sidebar when a share starts, unless a speaker
     layout (sidebar or cinema) is already picked, and back to the grid once a single
     stream is left. */
  useEffect(() => {
    if (!roomID) {
      return;
    }
    if (roomType === RoomType.Standard && participantWithScreen && !isSpeakerTemplate(state.layoutTemplate)) {
      patch({ layoutTemplate: RoomLayoutTemplate.SidebarLayout });
    }
  }, [roomID, roomType, participantWithScreen]);

  const streamCount = participantList.length + (participantWithScreen ? 1 : 0);
  // Last stream count seen for the current room; the rule only reacts to changes.
  const streamCountRef = useRef<{ roomID: string; count: number } | null>(null);
  useEffect(() => {
    if (!roomID) {
      streamCountRef.current = null;
      return;
    }
    const previous = streamCountRef.current;
    streamCountRef.current = { roomID, count: streamCount };
    if (!previous || previous.roomID !== roomID || previous.count === streamCount) {
      return;
    }
    if (
      roomType === RoomType.Standard
      && streamCount === 1
      && state.layoutTemplate !== RoomLayoutTemplate.GridLayout
    ) {
      patch({ layoutTemplate: RoomLayoutTemplate.GridLayout });
    }
  }, [roomID, roomType, streamCount]);

  /* Stage: a share taking or leaving the stage drops the pick. A new share outranks a
     picked camera, and a picked share is gone once it ends. */
  const sharerId = participantWithScreen?.userID;
  const sharerRef = useRef<{ roomID?: string; sharerId?: string } | null>(null);
  useEffect(() => {
    const previous = sharerRef.current;
    sharerRef.current = { roomID, sharerId };
    if (!roomID || !previous || previous.roomID !== roomID || previous.sharerId === sharerId) {
      return;
    }
    const selected = state.selectedStream;
    if (!selected) {
      return;
    }
    const stale = selected.streamType === VideoStreamType.Screen
      ? sharerId !== selected.userID
      : Boolean(sharerId);
    if (stale) {
      patch({ selectedStream: null });
    }
  }, [roomID, sharerId]);

  // Someone who left takes the pick with them, so coming back does not reclaim the stage.
  useEffect(() => {
    if (!roomID) {
      return undefined;
    }
    const handleParticipantLeft = ({ participant: userInfo }: { participant: RoomUser }) => {
      if (userInfo.userID === state.selectedStream?.userID) {
        patch({ selectedStream: null });
      }
    };
    subscribeEvent(RoomParticipantEvent.onParticipantLeft, handleParticipantLeft);
    return () => {
      unsubscribeEvent(RoomParticipantEvent.onParticipantLeft, handleParticipantLeft);
    };
  }, [roomID]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Lock: a board or an annotation only runs on the stage tile, and starting one already puts
     the share there. Holding the layout and the stage keeps it from landing in a thumbnail. */
  const layoutLocked = isSessionActive;
  const layoutLockedRef = useRef(layoutLocked);
  layoutLockedRef.current = layoutLocked;

  const setLayoutTemplate = useCallback((template: RoomLayoutTemplate) => {
    if (layoutLockedRef.current) {
      TUIToast.info(t('Layout.LockedByWhiteboard'));
      return;
    }
    patch({ layoutTemplate: template });
  }, []);

  /* Stage: the picked stream, then a share, then the default stage holder, then self. */
  const stageStream: StreamInfo | null = (() => {
    if (!roomID) {
      return null;
    }
    const selected = snapshot.selectedStream;
    if (selected?.streamType === VideoStreamType.Screen && participantWithScreen?.userID === selected.userID) {
      return { participant: participantWithScreen, streamType: VideoStreamType.Screen };
    }
    if (selected?.streamType === VideoStreamType.Camera) {
      // Someone who left is no longer in the list, so the pick falls through.
      const participant = participantList.find(item => item.userID === selected.userID);
      if (participant) {
        return { participant, streamType: VideoStreamType.Camera };
      }
    }
    if (participantWithScreen) {
      return { participant: participantWithScreen, streamType: VideoStreamType.Screen };
    }
    const participant = participantList.find(item => item.userID === snapshot.defaultStageUserId)
      ?? localParticipant;
    return participant ? { participant, streamType: VideoStreamType.Camera } : null;
  })();

  /* A share in a thumbnail is too small to draw on, so its annotation turns read-only there,
     the way the classroom handles a share in a side seat, and draws again back on the stage. */
  const canDraw = !isStageInPip && stageStream?.streamType === VideoStreamType.Screen;
  useEffect(() => {
    if (!roomID) {
      return;
    }
    void setInteractive(canDraw);
  }, [roomID, canDraw, setInteractive]);

  useEffect(() => () => {
    void setInteractive(true);
  }, [setInteractive]);

  /** Only the speaker layouts have a stage to swap. */
  const handleStreamDoubleClick = useCallback((streamInfo: StreamInfo) => {
    if (!isSpeakerTemplate(state.layoutTemplate)) {
      return;
    }
    patch({ selectedStream: { userID: streamInfo.participant.userID, streamType: streamInfo.streamType } });
  }, []);

  return {
    layoutTemplate: snapshot.layoutTemplate,
    layoutLocked,
    stageStream,
    setLayoutTemplate,
    handleStreamDoubleClick,
  };
}
