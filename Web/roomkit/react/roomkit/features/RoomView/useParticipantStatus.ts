import {
  DeviceStatus,
  NetworkQuality,
  ParticipantRole,
  useLoginStore,
  useRoomParticipantStore,
} from 'tuikit-atomicx-react/room';
import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { useI18n } from '../../i18n';
import { participantDisplayName } from '../Participants/participantData';

/** Conversation sits far below the reported ceiling of 100, so the mic level tops out here. */
const SPEECH_PEAK = 40;
const MIC_LEVEL_MIN = 0.3;

/**
 * What a tile shows about one participant: name, devices, speaking level, role, network.
 * Shared by the conference overlays and the classroom seats; an empty seat passes no one.
 */
export function useParticipantStatus(participant: RoomParticipant | undefined) {
  const { t } = useI18n();
  const { speakingUsers, localParticipant, networkQualities } = useRoomParticipantStore();
  const { loginUserInfo } = useLoginStore();

  const userID = participant?.userID ?? '';
  const displayName = participant ? participantDisplayName(participant) : '';
  const initial = displayName.charAt(0).toUpperCase();
  const isSelf = !!userID && userID === loginUserInfo?.userID;
  const isMicOn = participant?.microphoneStatus === DeviceStatus.On;
  const isCameraOn = participant?.cameraStatus === DeviceStatus.On;

  let volume = 0;
  if (userID) {
    const reported = speakingUsers.get(userID) ?? 0;
    // The engine reports the local user under "", so a self tile misses its own level.
    volume = userID !== localParticipant?.userID ? reported : Math.max(reported, speakingUsers.get('') ?? 0);
  }

  /** Engine reports 0 when silent, so any positive volume counts as speaking. */
  const isSpeaking = isMicOn && volume > 0;

  /** Share of the mic capsule the level fills, from MIC_LEVEL_MIN to 1; each tile maps it onto its own icon. */
  const micLevel = MIC_LEVEL_MIN + (1 - MIC_LEVEL_MIN) * Math.min(volume / SPEECH_PEAK, 1);

  const isOwner = participant?.role === ParticipantRole.Owner;
  let roleLabel = '';
  if (isOwner) {
    roleLabel = t('Participants.Owner');
  } else if (participant?.role === ParticipantRole.Admin) {
    roleLabel = t('Participants.Admin');
  }

  const isNetworkPoor = !!userID
    && (networkQualities.get(userID)?.quality ?? NetworkQuality.Unknown) >= NetworkQuality.Poor;

  return {
    displayName,
    initial,
    isSelf,
    isMicOn,
    isCameraOn,
    isSpeaking,
    micLevel,
    isOwner,
    roleLabel,
    isNetworkPoor,
  };
}
