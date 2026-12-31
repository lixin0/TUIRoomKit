import { useState } from 'react';
import { IconEduStageDown, IconHand, useI18n } from '../../../base';
import { StageCode } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';
import EduStageManagePanel from './EduStageManagePanel';
import './EduHandUpButton.scss';

export interface EduHandUpButtonProps {
  stage: EduSmallClassStage;
  isTeacher: boolean;
}

export function EduHandUpButton(props: EduHandUpButtonProps) {
  const { stage, isTeacher } = props;
  const { t } = useI18n();
  const [panelOpen, setPanelOpen] = useState(false);

  const isStaged = !isTeacher && stage.localStage === StageCode.Staged;
  const isHandUp = !isTeacher && stage.localStage === StageCode.HandUp;
  const handCount = stage.handUpList.length;
  const localHandUpTime = isHandUp ? stage.localHandUpTime : 0;

  let label = t(isHandUp ? 'Education.Stage.CancelHand' : 'Education.Stage.RaiseHand');
  if (isTeacher) {
    label = t('Education.Hands.View');
  } else if (isStaged) {
    label = t('Education.Roster.MoveDown');
  }

  function onClick() {
    if (isTeacher) {
      setPanelOpen(open => !open);
      return;
    }
    if (isStaged) {
      void stage.toggleDownStage();
      return;
    }
    void stage.toggleHandUp();
  }

  const triggerClasses = [
    'edu-handup-trigger',
    isHandUp ? 'is-handup' : '',
    isTeacher && panelOpen ? 'is-open' : '',
    localHandUpTime > 0 ? 'has-handup-countdown' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className="edu-handup-dock">
      {isTeacher && (
        <EduStageManagePanel
          open={panelOpen}
          stage={stage}
          onClose={() => setPanelOpen(false)}
        />
      )}
      <button
        type="button"
        className={triggerClasses}
        title={label}
        aria-label={label}
        onClick={onClick}
      >
        {isStaged
          ? <IconEduStageDown size={18} />
          : <IconHand size={localHandUpTime > 0 ? 16 : 18} />}
        {localHandUpTime > 0 && <span className="edu-handup-countdown">{localHandUpTime}</span>}
        {isTeacher && handCount > 0 && <span className="edu-handup-badge">{handCount}</span>}
      </button>
    </div>
  );
}

export default EduHandUpButton;
