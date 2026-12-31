import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { IconHand, useI18n } from '../../../base';
import { useParticipantPermission } from '../../Participants/participantData';
import { StageCode, useClassroomProtocol } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';
import './EduRosterHandUpButton.scss';

export interface EduRosterHandUpButtonProps {
  participant: RoomParticipant;
  stage?: EduSmallClassStage;
  isTeacher: boolean;
  disabled?: boolean;
  className?: string;
}

export function EduRosterHandUpButton(props: EduRosterHandUpButtonProps) {
  const { participant, stage, isTeacher, disabled = false, className } = props;
  const { t } = useI18n();
  const { isLocal } = useParticipantPermission();
  const { getStageCode } = useClassroomProtocol();

  const stageCode = getStageCode(participant);
  const isHandUp = stageCode === StageCode.HandUp;
  const isStaged = stageCode === StageCode.Staged;
  const isSelf = isLocal(participant);
  const canToggle = Boolean(stage) && !disabled && isSelf && !isTeacher && !isStaged;
  const localHandUpTime = canToggle && isHandUp && stage ? stage.localHandUpTime : 0;

  let label = t(isHandUp ? 'Education.Roster.HandUp' : 'Education.Roster.HandIdle');
  if (isSelf && isStaged) {
    label = t('Education.Toast.HandWhileStaged');
  } else if (isSelf) {
    label = t(isHandUp ? 'Education.Stage.CancelHand' : 'Education.Stage.RaiseHand');
  }

  const classes = [
    'edu-roster-handup-btn',
    className,
    isHandUp ? 'is-on' : '',
    localHandUpTime > 0 ? 'has-handup-countdown' : '',
  ].filter(Boolean).join(' ');

  const content = (
    <>
      <IconHand size={localHandUpTime > 0 ? 12 : 16} />
      {localHandUpTime > 0 && <span className="edu-handup-countdown">{localHandUpTime}</span>}
    </>
  );

  if (!canToggle) {
    return <span className={classes} title={label} aria-label={label}>{content}</span>;
  }
  return (
    <button
      className={classes}
      type="button"
      title={label}
      aria-label={label}
      onClick={() => stage?.toggleHandUp()}
    >
      {content}
    </button>
  );
}

export default EduRosterHandUpButton;
