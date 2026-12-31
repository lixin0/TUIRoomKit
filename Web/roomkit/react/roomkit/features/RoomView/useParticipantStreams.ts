import { useEffect, useRef, useState } from 'react';
import { DeviceStatus, VideoStreamType, useRoomParticipantStore } from 'tuikit-atomicx-react/room';
import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { useSortedParticipants } from '../Participants/participantData';
import { useShareParticipants } from '../Whiteboard/WhiteboardState';
import { nextSpeakerState } from './layoutRules';
import type { SpeakerState } from './layoutRules';

export type StreamInfo = {
  participant: RoomParticipant;
  streamType: VideoStreamType;
};

/** What a layout hands each tile's overlay slot; `tileRole` tells the stage from a strip thumb.
    `isStreamStopped` comes from RoomParticipantView: the stream shows no picture. */
export type TileSlotScope = StreamInfo & {
  tileRole?: 'stage' | 'thumb';
  isStreamStopped: boolean;
};

export function isCameraOff({ participant, streamType }: StreamInfo): boolean {
  return streamType === VideoStreamType.Camera && participant.cameraStatus !== DeviceStatus.On;
}

/** Web V2 does not expose playback state; project the stream's advertised device status. */
export function isStreamStopped({ participant, streamType }: StreamInfo): boolean {
  const status = streamType === VideoStreamType.Screen ? participant.screenShareStatus : participant.cameraStatus;
  return status !== DeviceStatus.On;
}

/** Sorted camera streams + optional screen share, for conference layout surfaces. */
export function useParticipantStreams() {
  const { participantWithScreen } = useShareParticipants();
  const sortedParticipants = useSortedParticipants();

  const cameraStreamList: StreamInfo[] = sortedParticipants
    .map(participant => ({ participant, streamType: VideoStreamType.Camera }));

  const screenStream: StreamInfo | null = participantWithScreen
    ? { participant: participantWithScreen, streamType: VideoStreamType.Screen }
    : null;

  const participantStreamList = screenStream ? [screenStream, ...cameraStreamList] : cameraStreamList;

  return { cameraStreamList, screenStream, participantStreamList };
}

/**
 * Picks for surfaces that hold a single stream.
 * - speakerStream: the current speaker's camera, or self until anyone speaks.
 * - stageStream: a screen share first, then speakerStream.
 */
export function useSingleStageStream() {
  const { localParticipant, participantList, participantWithScreen } = useShareParticipants();
  const { speakingUsers } = useRoomParticipantStore();

  const [speakerState, setSpeakerState] = useState<SpeakerState>({ speakerId: '', lastHeardAt: 0 });
  const localRef = useRef(localParticipant);
  localRef.current = localParticipant;

  useEffect(() => {
    const local = localRef.current;
    const mutedLocalUserId = local?.microphoneStatus === DeviceStatus.Off ? local.userID : '';
    setSpeakerState(state => nextSpeakerState(state, speakingUsers, Date.now(), mutedLocalUserId));
  }, [speakingUsers]);

  /** Nothing until someone speaks. */
  const { speakerId } = speakerState;
  const currentSpeaker = localParticipant?.userID === speakerId
    ? localParticipant
    : participantList.find(item => item.userID === speakerId);

  const speakerParticipant = currentSpeaker ?? localParticipant;
  const speakerStream: StreamInfo | null = speakerParticipant
    ? { participant: speakerParticipant, streamType: VideoStreamType.Camera }
    : null;

  const stageStream: StreamInfo | null = participantWithScreen
    ? { participant: participantWithScreen, streamType: VideoStreamType.Screen }
    : speakerStream;

  return { speakerStream, stageStream };
}
