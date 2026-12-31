import { useScreenShare } from '../ScreenShare/useScreenShare';
import { computed, ref, watch } from 'vue';
import { DeviceStatus, VideoStreamType, useRoomParticipantStore } from 'tuikit-atomicx-vue3/room';
import type { RoomParticipant } from 'tuikit-atomicx-vue3/room';
import { useSortedParticipants } from '../Participants/participantData';
import { nextSpeakerState } from './layoutRules';

export type StreamInfo = {
  participant: RoomParticipant;
  streamType: VideoStreamType;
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
  const { displayedSharer: participantWithScreen } = useScreenShare();
  const sortedParticipants = useSortedParticipants();

  const cameraStreamList = computed<StreamInfo[]>(() =>
    sortedParticipants.value.map(participant => ({ participant, streamType: VideoStreamType.Camera })),
  );

  const screenStream = computed<StreamInfo | null>(() =>
    participantWithScreen.value
      ? { participant: participantWithScreen.value, streamType: VideoStreamType.Screen }
      : null,
  );

  const participantStreamList = computed<StreamInfo[]>(() =>
    screenStream.value ? [screenStream.value, ...cameraStreamList.value] : cameraStreamList.value,
  );

  return { cameraStreamList, screenStream, participantStreamList };
}

/**
 * Picks for surfaces that hold a single stream.
 * - speakerStream: the current speaker's camera, or self until anyone speaks.
 * - stageStream: a screen share first, then speakerStream.
 */
export function useSingleStageStream() {
  const { displayedSharer: participantWithScreen } = useScreenShare();
  const { localParticipant, participantList, speakingUsers } = useRoomParticipantStore();

  const speakerState = ref({ speakerId: '', lastHeardAt: 0 });

  watch(speakingUsers, (volumes) => {
    const local = localParticipant.value;
    const mutedLocalUserId = local?.microphoneStatus === DeviceStatus.Off ? local.userID : '';
    speakerState.value = nextSpeakerState(speakerState.value, volumes, Date.now(), mutedLocalUserId);
  }, { deep: true });

  /** Nothing until someone speaks. */
  const currentSpeaker = computed<RoomParticipant | undefined>(() => {
    const { speakerId } = speakerState.value;
    if (localParticipant.value?.userID === speakerId) {
      return localParticipant.value;
    }
    return participantList.value.find(item => item.userID === speakerId);
  });

  const speakerStream = computed<StreamInfo | null>(() => {
    const participant = currentSpeaker.value ?? localParticipant.value;
    return participant ? { participant, streamType: VideoStreamType.Camera } : null;
  });

  const stageStream = computed<StreamInfo | null>(() => {
    const sharer = participantWithScreen.value;
    return sharer ? { participant: sharer, streamType: VideoStreamType.Screen } : speakerStream.value;
  });

  return { speakerStream, stageStream };
}
