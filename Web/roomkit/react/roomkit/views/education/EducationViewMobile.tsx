import { useRoomKitState } from '../../core/useRoomKitState';
import { useRef, useState } from 'react';
import { FillMode, RoomParticipantView, VideoStreamType, useLoginStore, useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-react/room';
import {
  IconChevronRightMobile,
  IconEduStageEmpty,
  RoomKitProvider,
  TUIButton,
  TUIDialog,
  TUIInput,
  TUILoading,
  TUIPopover,
  TUIWatermark,
  useI18n,
  useKeyboardAvoidance,
  useOrientation,
} from '../../base';
import type { RoomKitProviderExpose } from '../../base';
import type { ElementRef } from '../../base/headless/types';
import { useRoomEntry } from '../hooks/useRoomEntry';
import {
  CameraButtonMobile,
  ChatBullet,
  CurrentEduRoomInfoMobile,
  EduHandUpButtonMobile,
  LocalNetworkInfoMobile,
  MicButtonMobile,
  RoomChat,
  Trophy,
  useEduSmallClassStage,
  WhiteboardToolsMobile,
  WhiteboardView,
} from '../../features';
import { useAutoPlayDialog } from './hooks/useAutoPlayDialog';
import { useRoomExit } from './hooks/useRoomExit';
import { useClassroomNotices } from './hooks/useClassroomNotices';
import { useClassroomBoard } from './hooks/useClassroomBoard';
import EducationParticipantOverlay from './EducationParticipantOverlay';
import { ClassMode, padStudentSeats, useClassroom } from './hooks/useClassroom';
import { EDU_CLASS_EVENT_ID, useMemberNoticeSender } from '../../features/Chat/customMessage';
import './EducationViewMobile.scss';

export interface EducationViewMobileProps {
  roomName?: string;
  /** Scheduled class length, in minutes. Reserved for API parity with the Vue kit;
      the mobile topbar no longer renders a separate class-length label. */
  durationMinutes?: number;
  onLeave?: () => void;
}

/* Chrome on iOS carries the CriOS token (all iOS browsers are WebKit shells).
   In landscape the browser already keeps the page inside the notch gutters,
   so the env() side insets it reports would double with our own padding; the
   landscape CSS drops them for this token. */
const isIOSChrome = /CriOS/.test(navigator.userAgent) && (
  /iPad|iPhone|iPod/.test(navigator.userAgent)
  // iPadOS 13+ desktop-mode UA; the education mobile view can run there too.
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
);

export function EducationViewMobile(props: EducationViewMobileProps) {
  const { roomName = '', onLeave } = props;
  const { t } = useI18n();
  const uiConfig = useRoomKitState();

  const {
    isEnteringRoom, isPasswordRequired, loadingKey, password, passwordErrorKey, onPasswordInput, submitPassword, cancelPassword,
  } = useRoomEntry('education');
  const { loginUserInfo } = useLoginStore();
  const { localParticipant } = useRoomParticipantStore();
  const watermarkName = localParticipant?.nameCard || localParticipant?.userName || loginUserInfo?.nickname || '';
  const watermarkUserID = localParticipant?.userID || loginUserInfo?.userID || '';
  const watermarkText = watermarkName && watermarkUserID && watermarkName !== watermarkUserID
    ? `${watermarkName} ${watermarkUserID}`
    : (watermarkName || watermarkUserID);
  // The class-wide swap rides the teacher's metaData; the board and the teacher trade seats.
  const classroom = useClassroom();
  const { teacher, students, sharer, isShareInMain, classMode, isTeacher, isSelfDrawingAllowed } = classroom;
  // Mounted before the join runs, so tips catch events a late joiner receives.
  useClassroomNotices(classroom, { onLeave: () => onLeave?.() });
  useAutoPlayDialog();
  useMemberNoticeSender(EDU_CLASS_EVENT_ID);

  // H5 is student-only in this phase, so leaving is the only exit and the card
  // always carries the student copy.
  const { leaveRoom } = useRoomExit();
  const [leaveMenuOpen, setLeaveMenuOpen] = useState(false);

  async function exit() {
    setLeaveMenuOpen(false);
    await leaveRoom();
    onLeave?.();
  }

  const hostRef = useRef<RoomKitProviderExpose | null>(null);
  const rootRef = useRef<ElementRef>({
    get current() {
      return hostRef.current?.context.root ?? null;
    },
  }).current;
  const { orientation } = useOrientation(rootRef);

  /* Freeze the box while typing (the board keeps its slot, the keyboard may
     cover its bottom) and publish the keyboard top as --rk-keyboard-offset;
     the scene slides on that variable in the stylesheet. The freeze also
     normalizes WebKit builds that resize the layout with the keyboard. Scoped
     to portrait: the barrage composer owns landscape typing, and the offset
     math itself is platform-agnostic (Android Chrome overlays the keyboard
     by default and honors interactive-widget in the demo viewport). */
  useKeyboardAvoidance(rootRef, { enabled: () => orientation === 'portrait' });

  const { currentRoom } = useRoomStore();
  const roomID = currentRoom?.roomID || '';

  const isSmall = classMode === ClassMode.Small;
  const stage = useEduSmallClassStage(isSmall);
  const showTopDevices = stage.canUseLocalDevices;
  const showStudentHandUp = isSmall && !isTeacher;
  const isPortrait = orientation === 'portrait';
  const railStudents = isSmall && isPortrait ? padStudentSeats(stage.stagedStudents) : stage.stagedStudents;

  /** Keyed on the room owner, so the teacher's earlier lines keep the tag while they are away. */
  function isTeacherMessage(message: { from?: { userID?: string } }) {
    return Boolean(message.from?.userID) && message.from?.userID === currentRoom?.roomOwner?.userID;
  }
  // The classroom dock replaces the plugin bar on H5, so the session starts without it.
  useClassroomBoard(classroom, rootRef, isEnteringRoom, false);

  return (
    <RoomKitProvider ref={hostRef} className="education-mobile-root" scene="education">
      <div
        className="education-mobile"
        data-orient={orientation}
        data-mode={isSmall ? ClassMode.Small : ClassMode.OneToOne}
        data-browser={isIOSChrome ? 'ios-chrome' : undefined}
      >
        {!isEnteringRoom && (
          <>
            <header className="education-mobile-topbar">
              <div className="education-mobile-topbar-left">
                {/* Leaving needs a confirm card; the popover anchors it under the topbar. */}
                {uiConfig.widgetVisible.LeaveRoomWidget !== false && (
                  <TUIPopover
                    open={leaveMenuOpen}
                    placement="bottom-start"
                    offset={8}
                    padded={false}
                    onUpdateOpen={setLeaveMenuOpen}
                    contentSlot={(
                      <section className="education-leave-card" role="dialog" aria-label={t('Education.Leave.StudentTitle')}>
                        <h3 className="education-leave-card-title">
                          {t('Education.Leave.StudentTitle')}
                        </h3>
                        <p className="education-leave-card-body">
                          {t('Education.Leave.StudentBody')}
                        </p>
                        <div className="education-leave-card-actions">
                          <TUIButton size="sm" onClick={() => setLeaveMenuOpen(false)}>
                            {t('Education.Leave.StudentCancel')}
                          </TUIButton>
                          <TUIButton variant="danger" size="sm" onClick={exit}>
                            {t('Education.Leave.StudentConfirm')}
                          </TUIButton>
                        </div>
                      </section>
                    )}
                  >
                    <button
                      className="education-mobile-back"
                      type="button"
                      aria-label={t('Education.Leave')}
                      aria-haspopup="dialog"
                      aria-expanded={leaveMenuOpen}
                    >
                      <IconChevronRightMobile size={20} />
                    </button>
                  </TUIPopover>
                )}
                <CurrentEduRoomInfoMobile shareLink={uiConfig.shareLink} roomName={roomName} orientation={orientation} />
                <LocalNetworkInfoMobile orientation={orientation} />
              </div>
              {showTopDevices && (
                <div className="education-mobile-topbar-right">
                  {uiConfig.widgetVisible.MicWidget !== false && <MicButtonMobile size={18} />}
                  {uiConfig.widgetVisible.CameraWidget !== false && <CameraButtonMobile />}
                </div>
              )}
            </header>

            <main className="education-mobile-body">
              {/* The swap only moves the board and the teacher between grid areas, so neither
                  the video element nor the board canvas is rebuilt. */}
              <div
                className={['education-mobile-board', isShareInMain ? 'is-main' : 'is-side'].join(' ')}
              >
                <div className="education-mobile-board-frame">
                  <TUIWatermark content={watermarkText} font={{ fontSize: 14 }} gap={[84, 63]} maxWidth={150}>
                    {sharer
                      ? (
                        <>
                          <div className="education-mobile-board-stream">
                            <RoomParticipantView
                              participant={sharer}
                              streamType={VideoStreamType.Screen}
                              fillMode={FillMode.Fit}
                            />
                          </div>
                          <WhiteboardView participant={sharer} streamType={VideoStreamType.Screen} />
                          {/* Read-only in the side seat, so the dock only rides the stage board. */}
                          {isShareInMain && (isTeacher || isSelfDrawingAllowed) && uiConfig.widgetVisible.AnnotationWidget !== false && <WhiteboardToolsMobile />}
                        </>
                      )
                      : (
                        <div className="education-mobile-board-empty">
                          <IconEduStageEmpty className="edu-stage-empty-art" />
                          <span className="education-mobile-board-empty-text">{t('Education.StageEmpty')}</span>
                        </div>
                      )}
                  </TUIWatermark>
                </div>
              </div>

              {roomID && uiConfig.widgetVisible.RoomChatWidget !== false && (
                <ChatBullet
                  key={roomID}
                  className="education-mobile-barrage"
                  channel={roomID}
                  collapsible
                  placeholderKey={isSmall ? 'Education.Chat.Placeholder' : 'Education.Chat.PlaceholderOnetoone'}
                />
              )}
              {showStudentHandUp && !isPortrait && (
                <EduHandUpButtonMobile
                  className="education-mobile-handup-float"
                  stage={stage}
                  landscape
                />
              )}

              {isSmall
                ? (
                  <TUIWatermark
                    className="education-mobile-rail"
                    content={watermarkText}
                    font={{ fontSize: 14 }}
                    gap={[84, 63]}
                    maxWidth={150}
                  >
                    <div className="education-mobile-tile is-teacher">
                      <RoomParticipantView participant={teacher} streamType={VideoStreamType.Camera}>
                        <EducationParticipantOverlay
                          participant={teacher}
                          role="teacher"
                          faceSize={36}
                          isMobile
                          showSpeakingHalo
                          hideLabel={isPortrait}
                        />
                      </RoomParticipantView>
                    </div>
                    {railStudents.map((student, index) => (
                      <div
                        key={student?.userID ?? `empty-${index}`}
                        className="education-mobile-tile"
                        data-trophy-landing={student?.userID}
                      >
                        <RoomParticipantView participant={student} streamType={VideoStreamType.Camera}>
                          <EducationParticipantOverlay
                            participant={student}
                            role="student"
                            faceSize={36}
                            isMobile
                            showSpeakingHalo
                            hideLabel={isPortrait}
                          />
                        </RoomParticipantView>
                      </div>
                    ))}
                  </TUIWatermark>
                )
                : (
                  <TUIWatermark
                    className={['education-mobile-tile', isShareInMain ? 'is-side' : 'is-main'].join(' ')}
                    content={watermarkText}
                    font={{ fontSize: 14 }}
                    gap={[84, 63]}
                    maxWidth={150}
                  >
                    <RoomParticipantView
                      participant={teacher}
                      streamType={VideoStreamType.Camera}
                      fillMode={isShareInMain ? FillMode.Fill : FillMode.Fit}
                    >
                      <EducationParticipantOverlay
                        participant={teacher}
                        role="teacher"
                        faceSize={isShareInMain ? 36 : 72}
                        isMobile
                      />
                    </RoomParticipantView>
                  </TUIWatermark>
                )}
              {!isSmall && (
                <TUIWatermark
                  className="education-mobile-tile education-mobile-seat-student"
                  data-trophy-landing={students[0]?.userID || ''}
                  content={watermarkText}
                  font={{ fontSize: 14 }}
                  gap={[84, 63]}
                  maxWidth={150}
                >
                  <RoomParticipantView participant={students[0]} streamType={VideoStreamType.Camera}>
                    <EducationParticipantOverlay participant={students[0]} role="student" faceSize={36} isMobile />
                  </RoomParticipantView>
                </TUIWatermark>
              )}

              {uiConfig.widgetVisible.RoomChatWidget !== false && (
                <section className="education-mobile-chat">
                  <RoomChat
                    className="education-mobile-chat-body"
                    mobile
                    isActive
                    isHideTimestamp
                    isShowNewMessages
                    isShowNotice={isSmall && orientation === 'portrait'}
                    placeholder={t('Education.Chat.PlaceholderOnetoone')}
                    metaSlot={({ message }) => (isTeacherMessage(message)
                      ? <span className="education-mobile-teacher-tag">{t('Education.Teacher')}</span>
                      : null)}
                    inputPrefixSlot={showStudentHandUp ? <EduHandUpButtonMobile stage={stage} /> : undefined}
                  />
                </section>
              )}
            </main>
            {/* Scene-wide: the celebration plays from the same trophy count the roster shows. */}
            <Trophy />
          </>
        )}

        {loadingKey && (
          <div className="education-mobile-join-loading">
            <TUILoading variant="card" size="lg" tip={t(loadingKey)} />
          </div>
        )}
        <TUIDialog
          open={isPasswordRequired}
          title={t('RoomEntry.PasswordTitle')}
          width="420px"
          confirmText={t('RoomEntry.Join')}
          cancelText={t('RoomEntry.Cancel')}
          closable={false}
          closeOnOverlay={false}
          onConfirm={submitPassword}
          onCancel={cancelPassword}
          onUpdateOpen={(open) => {
            if (!open && isPasswordRequired) {
              cancelPassword();
            }
          }}
        >
          <TUIInput
            modelValue={password}
            type="password"
            showPassword
            maxlength={6}
            textAlign="center"
            autoFocus
            status={passwordErrorKey ? 'error' : 'default'}
            onUpdateModelValue={onPasswordInput}
            onEnter={submitPassword}
          />
          {passwordErrorKey && (
            <p className="education-mobile-join-error">
              {t(passwordErrorKey)}
            </p>
          )}
        </TUIDialog>
      </div>
    </RoomKitProvider>
  );
}

export default EducationViewMobile;
