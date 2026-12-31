import { useEffect, useRef } from 'react';
import { IconClose, TUISwitch, useDrag, useI18n } from '../../../base';
import { participantDisplayName } from '../../Participants/participantData';
import BoardAuthButton from '../ClassControls/BoardAuthButton';
import TrophyButton from '../ClassControls/TrophyButton';
import { MAX_STUDENT_STAGE_SEATS } from '../classroomProtocol';
import type { EduSmallClassStage } from '../useEduSmallClassStage';
import './EduStageManagePanel.scss';

export interface EduStageManagePanelProps {
  stage: EduSmallClassStage;
  open: boolean;
  onClose: () => void;
}

const VIEWPORT_PAD = 8;

export function EduStageManagePanel(props: EduStageManagePanelProps) {
  const { stage, open, onClose } = props;
  const { stagedStudents, handUpList, autoStage } = stage;
  const { t } = useI18n();
  const stageCount = `${stagedStudents.length}/${MAX_STUDENT_STAGE_SEATS}`;

  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef({ left: 0, top: 0 });

  function placePanel(viewportLeft: number, viewportTop: number) {
    const panel = panelRef.current;
    const parent = panel?.offsetParent;
    if (!panel || !(parent instanceof HTMLElement)) return;
    const parentRect = parent.getBoundingClientRect();
    const left = viewportLeft - parentRect.left;
    const top = viewportTop - parentRect.top;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    panel.style.left = `${Math.max(
      VIEWPORT_PAD - parentRect.left,
      Math.min(left, window.innerWidth - VIEWPORT_PAD - panel.offsetWidth - parentRect.left),
    )}px`;
    panel.style.top = `${Math.max(
      VIEWPORT_PAD - parentRect.top,
      Math.min(top, window.innerHeight - VIEWPORT_PAD - panel.offsetHeight - parentRect.top),
    )}px`;
  }

  const { isDragging } = useDrag(panelRef, {
    handle: (event) => {
      const { target } = event;
      return target instanceof Element
        && !target.closest('button, a, input, textarea, select, .edu-stage-manage-list');
    },
    onStart: () => {
      const rect = panelRef.current?.getBoundingClientRect();
      if (rect) dragOriginRef.current = { left: rect.left, top: rect.top };
    },
    onDrag: ({ dx, dy }) => {
      placePanel(dragOriginRef.current.left + dx, dragOriginRef.current.top + dy);
    },
  });

  useEffect(() => {
    function keepPanelInView() {
      const panel = panelRef.current;
      if (!panel || panel.style.left === '') return;
      const rect = panel.getBoundingClientRect();
      placePanel(rect.left, rect.top);
    }
    window.addEventListener('resize', keepPanelInView);
    return () => window.removeEventListener('resize', keepPanelInView);
  }, []);

  return (
    <div
      ref={panelRef}
      className={['edu-stage-manage-panel', isDragging ? 'is-dragging' : ''].filter(Boolean).join(' ')}
      style={{ display: open ? undefined : 'none' }}
    >
      <button
        type="button"
        className="edu-stage-manage-close"
        title={t('RoomCommon.Close')}
        aria-label={t('RoomCommon.Close')}
        onClick={onClose}
      >
        <IconClose size={12} />
      </button>

      <section className="edu-stage-manage-section">
        <header className="edu-stage-manage-section-head">
          <span className="edu-stage-manage-section-title">
            {t('Education.Hands.StageTitle')}
            <em>{stageCount}</em>
          </span>
          <button
            type="button"
            className="edu-stage-manage-clear-btn"
            disabled={!stagedStudents.length}
            onClick={() => stage.removeAllStage()}
          >
            {t('Education.Hands.AllDown')}
          </button>
        </header>
        <ul className="edu-stage-manage-list">
          {stagedStudents.map(student => (
            <li key={student.userID} className="edu-stage-manage-item">
              <span className="edu-stage-manage-name">{participantDisplayName(student)}</span>
              <span className="edu-stage-manage-actions">
                <BoardAuthButton
                  className="edu-stage-manage-icon-btn is-board"
                  participant={student}
                  isTeacher
                  size={16}
                />
                <TrophyButton
                  className="edu-stage-manage-icon-btn is-trophy"
                  participant={student}
                  isTeacher
                  showCount
                  size={16}
                />
                <button
                  type="button"
                  className="edu-stage-manage-action-btn is-secondary"
                  onClick={() => stage.removeStage(student)}
                >
                  {t('Education.Roster.MoveDown')}
                </button>
              </span>
            </li>
          ))}
          {!stagedStudents.length && (
            <li className="edu-stage-manage-empty">
              {t('Education.Hands.StageEmpty')}
            </li>
          )}
        </ul>
      </section>

      <section className="edu-stage-manage-section">
        <header className="edu-stage-manage-section-head">
          <span className="edu-stage-manage-section-title">
            {t('Education.Hands.Title')}
            <em>{handUpList.length}</em>
          </span>
          <button
            type="button"
            className="edu-stage-manage-clear-btn"
            disabled={!handUpList.length}
            onClick={() => stage.clearAllHandUp()}
          >
            {t('Education.Hands.Clear')}
          </button>
        </header>
        <ul className="edu-stage-manage-list">
          {handUpList.map(student => (
            <li key={student.userID} className="edu-stage-manage-item">
              <span className="edu-stage-manage-name">{participantDisplayName(student)}</span>
              <span className="edu-stage-manage-actions">
                <button
                  type="button"
                  className="edu-stage-manage-action-btn"
                  onClick={() => stage.moveStudentOnStage(student)}
                >
                  {t('Education.Roster.MoveUp')}
                </button>
                <button
                  type="button"
                  className="edu-stage-manage-action-btn is-secondary"
                  onClick={() => stage.ignoreHandUp(student)}
                >
                  {t('Education.Hands.Ignore')}
                </button>
              </span>
            </li>
          ))}
          {!handUpList.length && (
            <li className="edu-stage-manage-empty">
              {t('Education.Hands.Empty')}
            </li>
          )}
        </ul>
      </section>

      <footer className="edu-stage-manage-footer">
        <span>{t('Education.Hands.AutoStage')}</span>
        <TUISwitch size="sm" modelValue={autoStage} onChange={() => stage.toggleAutoStage()} />
      </footer>
    </div>
  );
}

export default EduStageManagePanel;
