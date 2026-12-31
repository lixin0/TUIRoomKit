/* Renders only the icon button; the roster cell and the seat overlay style it from outside. */
import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { IconTrophyUi, useI18n } from '../../../base';
import { useParticipantPermission } from '../../Participants/participantData';
import { readTrophyCount, useSendTrophy } from '../Trophy/trophyActions';
import './TrophyButton.scss';

export interface TrophyButtonProps {
  /** A student: only students receive trophies. */
  participant: RoomParticipant;
  isTeacher: boolean;
  size: number;
  showCount?: boolean;
  className?: string;
}

export function TrophyButton(props: TrophyButtonProps) {
  const { participant, isTeacher, size, showCount = false, className } = props;
  const { t } = useI18n();
  const { isLocal } = useParticipantPermission();
  const sendTrophy = useSendTrophy();

  const trophyCount = readTrophyCount(participant);
  /** Only the teacher awards, and never to themselves. */
  const canControl = isTeacher && !isLocal(participant);
  const label = t(canControl ? 'Education.Roster.GiveTrophy' : 'Education.Roster.Trophy');
  const classes = [className, trophyCount > 0 ? 'is-on' : ''].filter(Boolean).join(' ');
  const content = (
    <>
      <IconTrophyUi size={size} />
      {showCount && trophyCount > 0 && <small className="edu-trophy-count">{trophyCount}</small>}
    </>
  );

  if (!canControl) {
    return (
      <span className={classes} title={label} aria-label={label}>
        {content}
      </span>
    );
  }
  return (
    <button className={classes} type="button" title={label} aria-label={label} onClick={() => sendTrophy(participant)}>
      {content}
    </button>
  );
}

export default TrophyButton;
