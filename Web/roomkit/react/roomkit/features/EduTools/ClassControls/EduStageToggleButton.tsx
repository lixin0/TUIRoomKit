import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { IconEduStageDown, IconEduStagePodium, useI18n } from '../../../base';
import { useParticipantPermission } from '../../Participants/participantData';
import { StageCode, useClassroomProtocol } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';

export interface EduStageToggleButtonProps {
  participant: RoomParticipant;
  stage?: EduSmallClassStage;
  isTeacher: boolean;
  size: number;
  className?: string;
}

export function EduStageToggleButton(props: EduStageToggleButtonProps) {
  const { participant, stage, isTeacher, size, className } = props;
  const { t } = useI18n();
  const { isLocal } = useParticipantPermission();
  const { getStageCode } = useClassroomProtocol();

  const isStaged = getStageCode(participant) === StageCode.Staged;
  const isSelf = isLocal(participant);
  const canControl = Boolean(stage) && (isSelf ? isStaged : isTeacher);
  const label = t(isStaged ? 'Education.Roster.MoveDown' : 'Education.Roster.MoveUp');
  const classes = [className, isStaged ? 'is-on' : ''].filter(Boolean).join(' ');
  const icon = isStaged ? <IconEduStageDown size={size} /> : <IconEduStagePodium size={size} />;

  function onClick() {
    if (!stage) return;
    if (isSelf) {
      void stage.toggleDownStage();
    } else if (isStaged) {
      void stage.removeStage(participant);
    } else {
      void stage.moveStudentOnStage(participant);
    }
  }

  if (!canControl) {
    return <span className={classes} title={label} aria-label={label}>{icon}</span>;
  }
  return (
    <button className={classes} type="button" title={label} aria-label={label} onClick={onClick}>
      {icon}
    </button>
  );
}

export default EduStageToggleButton;
