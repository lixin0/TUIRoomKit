/* Renders only the icon button; the roster cell and the seat overlay style it from outside. */
import { DeviceStatus, useDeviceStore } from 'tuikit-atomicx-react/room';
import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { IconCam, IconCamOff, useI18n } from '../../../base';
import { useParticipantActions } from '../../Participants/participantActions';
import { useParticipantPermission } from '../../Participants/participantData';

export interface CameraControlButtonProps {
  participant: RoomParticipant;
  /** The teacher may close anyone's camera and ask anyone to open it. */
  isTeacher: boolean;
  size: number;
  canToggleOwnDevice?: () => boolean;
  disabled?: boolean;
  className?: string;
}

export function CameraControlButton(props: CameraControlButtonProps) {
  const { participant, isTeacher, size, canToggleOwnDevice, disabled = false, className } = props;
  const { t } = useI18n();
  const { cameraStatus } = useDeviceStore();
  const { isLocal } = useParticipantPermission();
  const { toggleCam } = useParticipantActions({ education: true });

  const isSelf = isLocal(participant);
  /** The local device state is live for one's own camera; the participant record can lag behind it. */
  const isCameraOn = (isSelf ? cameraStatus : participant.cameraStatus) === DeviceStatus.On;
  /** A student works only their own camera; anyone else's shows as status. */
  const canControl = !disabled && (isSelf || isTeacher);
  let label = t(isCameraOn ? 'Participants.CamOnHint' : 'Participants.CamOffHint');
  if (canControl) {
    label = isCameraOn
      ? t('Participants.CamClose')
      : t(isTeacher && !isSelf ? 'Education.Roster.RequestCamera' : 'Participants.CamOpen');
  }
  const classes = [className, isCameraOn ? 'is-on' : ''].filter(Boolean).join(' ');
  const icon = isCameraOn ? <IconCam size={size} /> : <IconCamOff size={size} />;

  if (!canControl) {
    return <span className={classes} title={label} aria-label={label}>{icon}</span>;
  }
  return (
    <button
      className={classes}
      type="button"
      title={label}
      aria-label={label}
      onClick={() => (!canToggleOwnDevice || canToggleOwnDevice()) && toggleCam(participant)}
    >
      {icon}
    </button>
  );
}

export default CameraControlButton;
