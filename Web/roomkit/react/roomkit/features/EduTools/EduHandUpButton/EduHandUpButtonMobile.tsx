import { IconEduStageDown, IconHand } from '../../../base';
import { StageCode } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';
import './EduHandUpButtonMobile.scss';

export interface EduHandUpButtonMobileProps {
  stage: EduSmallClassStage;
  landscape?: boolean;
  className?: string;
}

export function EduHandUpButtonMobile(props: EduHandUpButtonMobileProps) {
  const { stage, landscape = false, className } = props;

  const isStaged = stage.localStage === StageCode.Staged;
  const isHandUp = stage.localStage === StageCode.HandUp;
  const localHandUpTime = isHandUp ? stage.localHandUpTime : 0;
  let iconSize = landscape ? 18 : 20;
  if (localHandUpTime > 0) {
    iconSize = 14;
  }

  const classes = [
    'edu-handup-mobile',
    landscape ? 'is-landscape' : '',
    isHandUp ? 'is-handup' : '',
    localHandUpTime > 0 ? 'has-handup-countdown' : '',
    className,
  ].filter(Boolean).join(' ');

  return (
    <button
      type="button"
      className={classes}
      onClick={() => (isStaged ? stage.toggleDownStage() : stage.toggleHandUp())}
    >
      {isStaged
        ? <IconEduStageDown size={iconSize} />
        : <IconHand size={iconSize} />}
      {localHandUpTime > 0 && <span className="edu-handup-countdown">{localHandUpTime}</span>}
    </button>
  );
}

export default EduHandUpButtonMobile;
