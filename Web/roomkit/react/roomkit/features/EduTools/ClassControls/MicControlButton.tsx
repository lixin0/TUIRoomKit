/* Renders only the icon button; the roster cell and the seat overlay style it from outside. */
import { DeviceStatus } from 'tuikit-atomicx-react/room';
import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { IconMic, IconMicOff, useI18n } from '../../../base';
import { useParticipantActions } from '../../Participants/participantActions';
import { useParticipantPermission } from '../../Participants/participantData';

export interface MicControlButtonProps {
  participant: RoomParticipant;
  /** The teacher may close anyone's mic and ask anyone to open it. */
  isTeacher: boolean;
  size: number;
  canToggleOwnDevice?: () => boolean;
  disabled?: boolean;
  className?: string;
}

export function MicControlButton(props: MicControlButtonProps) {
  const { participant, isTeacher, size, canToggleOwnDevice, disabled = false, className } = props;
  const { t } = useI18n();
  const { isLocal } = useParticipantPermission();
  const { toggleMic } = useParticipantActions({ education: true });

  const isSelf = isLocal(participant);
  const isMicOn = participant.microphoneStatus === DeviceStatus.On;
  /** A student works only their own mic; anyone else's shows as status. */
  const canControl = !disabled && (isSelf || isTeacher);
  let label = t(isMicOn ? 'Participants.MicOnHint' : 'Participants.MicOffHint');
  if (canControl) {
    label = isMicOn
      ? t('Participants.MicClose')
      : t(isTeacher && !isSelf ? 'Education.Roster.RequestMic' : 'Participants.MicOpen');
  }
  const classes = [className, isMicOn ? 'is-on' : ''].filter(Boolean).join(' ');
  const icon = isMicOn ? <IconMic size={size} /> : <IconMicOff size={size} />;

  if (!canControl) {
    return <span className={classes} title={label} aria-label={label}>{icon}</span>;
  }
  return (
    <button
      className={classes}
      type="button"
      title={label}
      aria-label={label}
      onClick={() => (!canToggleOwnDevice || canToggleOwnDevice()) && toggleMic(participant)}
    >
      {icon}
    </button>
  );
}

export default MicControlButton;
