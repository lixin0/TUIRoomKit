import { useRoomKitState } from '../../../core/useRoomKitState';
import { useEffect, useRef, useState } from 'react';
import { useLoginStore, useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-react/room';
import {
  IconPhone,
  RoomKitProvider,
  TUIButton,
  TUIDialog,
  TUIInput,
  TUILoading,
  TUIMessageBox,
  TUIPopover,
  TUIPopup,
  TUIWatermark,
} from '../../../base';
import { useI18n } from '../../../i18n';
import { useRoomEntry } from '../../hooks/useRoomEntry';
import {
  AnnotationButtonMobile,
  CameraButtonMobile,
  CaptionOverlayMobile,
  CaptionSettingsMobile,
  ChatButtonMobile,
  CloudRecordingButtonMobile,
  CloudRecordingStatusMobile,
  CurrentRoomInfoMobile,
  LiveCaptionButtonMobile,
  LiveSummary,
  LocalNetworkInfoMobile,
  MicButtonMobile,
  ParticipantButtonMobile,
  ParticipantListMobile,
  QualityMonitor,
  RoomChat,
  RoomViewMobile,
  SettingButtonMobile,
  SettingsDialogMobile,
  SummaryButtonMobile,
  SummaryStatusMobile,
  TranscriptButtonMobile,
  TranscriptListMobile,
  TranscriptionStatusMobile,
  useASRState,
  useQualityMonitor,
  useSingleStageStream,
  useSummaryState,
} from '../../../features';
import OverflowToolbarMobile from '../../../layouts/OverflowToolbarMobile';
import { useStatusOverflow } from '../../../layouts/TopbarStatusButton/useStatusOverflow';
import { useAutoPlayDialog } from './hooks/useAutoPlayDialog';
import { useRoomExit } from './hooks/useRoomExit';
import { useRoomTips } from './hooks/useRoomTips';
import './ConferenceViewMobile.scss';

export interface ConferenceViewMobileProps {
  roomName?: string;
  onLeave?: () => void;
}

function ConferenceQualityMonitor() {
  const metrics = useQualityMonitor();
  return <QualityMonitor {...metrics} mobile />;
}

export function ConferenceViewMobile(props: ConferenceViewMobileProps) {
  const { roomName = '', onLeave } = props;
  const { t } = useI18n();

  const {
    isEnteringRoom, isPasswordRequired, loadingKey, password, passwordErrorKey, onPasswordInput, submitPassword, cancelPassword,
  } = useRoomEntry();

  const uiConfig = useRoomKitState();
  const ParticipantViewUI = uiConfig.participantViewUI;
  const { currentRoom } = useRoomStore();
  const { loginUserInfo } = useLoginStore();
  const { localParticipant } = useRoomParticipantStore();
  const watermarkName = localParticipant?.nameCard || localParticipant?.userName || loginUserInfo?.nickname || '';
  const watermarkUserID = localParticipant?.userID || loginUserInfo?.userID || '';
  const watermarkText = watermarkName && watermarkUserID && watermarkName !== watermarkUserID
    ? `${watermarkName} ${watermarkUserID}`
    : (watermarkName || watermarkUserID);
  const [annotating, setAnnotating] = useState(false);
  // The share page's corner window follows the speaker, like the desktop mini window.
  const { speakerStream } = useSingleStageStream();
  const participantCount = currentRoom?.participantCount ?? 0;
  // Mounted before the join runs, so the recording notice catches the start event a late joiner receives.
  useRoomTips({ onLeave: () => onLeave?.() });
  useAutoPlayDialog();

  const { canEndRoom, leaveRoom, endRoom } = useRoomExit();
  const [leaveMenuOpen, setLeaveMenuOpen] = useState(false);

  async function exit(action: 'leave' | 'end') {
    setLeaveMenuOpen(false);
    if (action === 'end') {
      const confirmed = await TUIMessageBox.danger({
        title: t('Room.EndConfirmTitle'),
        message: t('Room.EndConfirmBody'),
        confirmText: t('Room.End'),
        cancelText: t('Cancel'),
        closable: false,
      });
      if (!confirmed) return;
    }
    await (action === 'end' ? endRoom() : leaveRoom());
    onLeave?.();
  }

  const topbarRef = useRef<HTMLElement | null>(null);
  const statusCompact = useStatusOverflow(
    () => topbarRef.current?.querySelector<HTMLElement>('.current-room-info-mobile-meta') ?? null,
  );

  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [captionSettingsOpen, setCaptionSettingsOpen] = useState(false);
  const { isCaptionShown } = useASRState();
  const { isSummaryOn } = useSummaryState();

  useEffect(() => {
    if (activePanel !== 'transcript') {
      setCaptionSettingsOpen(false);
    }
  }, [activePanel]);

  useEffect(() => {
    if (!isSummaryOn) {
      closePanel('minutes');
    }
  }, [isSummaryOn]);

  function togglePanel(id: string, open?: boolean) {
    if (open === true) {
      setActivePanel(id);
      return;
    }
    if (open === false) {
      closePanel(id);
      return;
    }
    setActivePanel(activePanel === id ? null : id);
  }

  function closePanel(id: string) {
    setActivePanel(current => (current === id ? null : current));
  }

  function toggleMinutesPanel(open: boolean) {
    togglePanel('minutes', open);
  }

  return (
    <RoomKitProvider className="conference-mobile-root">
      <div className="conference-mobile">
        {!isEnteringRoom && (
          <>
            <header ref={topbarRef} className="conference-mobile-topbar">
              <CurrentRoomInfoMobile
                shareLink={uiConfig.shareLink}
                roomName={roomName}
                metaSlot={(
                  <>
                    <LocalNetworkInfoMobile compact />
                    <CloudRecordingStatusMobile compact={statusCompact} />
                    {uiConfig.widgetVisible.SummaryWidget !== false && (
                      <SummaryStatusMobile compact={statusCompact} />
                    )}
                    {uiConfig.widgetVisible.AIToolsWidget !== false && (
                      <TranscriptionStatusMobile compact={statusCompact} />
                    )}
                  </>
                )}
              />
              {uiConfig.widgetVisible.LeaveRoomWidget !== false && (
                <div className="conference-mobile-leave">
                  <TUIPopover
                    open={leaveMenuOpen}
                    disabled={!canEndRoom}
                    placement="bottom-end"
                    offset={10}
                    padded={false}
                    showArrow
                    onUpdateOpen={setLeaveMenuOpen}
                    contentSlot={(
                      <div className="conference-mobile-leave-menu" role="menu">
                        <TUIButton variant="danger" block role="menuitem" onClick={() => exit('end')}>
                          {t('Room.End')}
                        </TUIButton>
                        <TUIButton variant="ghost" block role="menuitem" onClick={() => exit('leave')}>
                          {t('Room.Leave')}
                        </TUIButton>
                      </div>
                    )}
                  >
                    <TUIButton
                      className={['conference-mobile-leave-trigger', leaveMenuOpen ? 'is-open' : ''].filter(Boolean).join(' ')}
                      variant="danger"
                      aria-label={leaveMenuOpen ? t('Room.Cancel') : t('Room.Leave')}
                      aria-haspopup={canEndRoom ? 'menu' : undefined}
                      aria-expanded={canEndRoom ? leaveMenuOpen : undefined}
                      onClick={() => {
                        if (!canEndRoom) {
                          void exit('leave');
                        }
                      }}
                      iconSlot={leaveMenuOpen ? undefined : <IconPhone className="conference-mobile-leave-icon" size={15} />}
                    >
                      {leaveMenuOpen ? t('Room.Cancel') : null}
                    </TUIButton>
                  </TUIPopover>
                </div>
              )}
            </header>

            <main className="conference-mobile-stage">
              <TUIWatermark content={watermarkText} font={{ fontSize: 14 }} gap={[84, 63]} maxWidth={150}>
                <RoomViewMobile
                  hideOverlay={Boolean(ParticipantViewUI)}
                  shareLocked={annotating}
                  pipParticipant={speakerStream?.participant}
                  participantViewUISlot={ParticipantViewUI
                    ? ({ participant, streamType }) => (
                      <ParticipantViewUI participant={participant} streamType={streamType} />
                    )
                    : undefined}
                />
              </TUIWatermark>
              {isCaptionShown && (
                <CaptionOverlayMobile
                  className="conference-mobile-caption"
                  onOpenSettings={() => setCaptionSettingsOpen(true)}
                />
              )}
            </main>

            <footer className="conference-mobile-toolbar">
              {uiConfig.widgetVisible.MicWidget !== false && <MicButtonMobile />}
              {uiConfig.widgetVisible.CameraWidget !== false && <CameraButtonMobile />}
              <OverflowToolbarMobile
                className="conference-mobile-toolbar-overflow"
                moreSlot={(
                  <>
                    {uiConfig.widgetVisible.AIToolsWidget !== false && <LiveCaptionButtonMobile />}
                    {uiConfig.widgetVisible.AIToolsWidget !== false && (
                      <TranscriptButtonMobile
                        transcriptOpen={activePanel === 'transcript'}
                        onToggle={() => togglePanel('transcript')}
                      />
                    )}
                  </>
                )}
              >
                {uiConfig.widgetVisible.MemberWidget !== false && (
                  <ParticipantButtonMobile
                    active={activePanel === 'participants'}
                    onClick={() => togglePanel('participants')}
                  />
                )}
                {uiConfig.widgetVisible.RoomChatWidget !== false && (
                  <ChatButtonMobile
                    active={activePanel === 'chat'}
                    isChatActive={activePanel === 'chat'}
                    onClick={() => togglePanel('chat')}
                  />
                )}
                {uiConfig.widgetVisible.RecordingWidget !== false && <CloudRecordingButtonMobile />}
                {uiConfig.widgetVisible.SummaryWidget !== false && (
                  <SummaryButtonMobile
                    panelOpen={activePanel === 'minutes'}
                    onTogglePanel={toggleMinutesPanel}
                  />
                )}
                {uiConfig.widgetVisible.AnnotationWidget !== false && <AnnotationButtonMobile onUpdateActive={setAnnotating} />}
                {uiConfig.widgetVisible.SettingsWidget !== false && <SettingButtonMobile onClick={() => setSettingsOpen(true)} />}
              </OverflowToolbarMobile>
            </footer>

            <TUIPopup
              open={activePanel === 'chat'}
              height="84%"
              title={t('Chat.Title')}
              onUpdateOpen={(open) => {
                if (!open) {
                  closePanel('chat');
                }
              }}
            >
              <RoomChat className="conference-mobile-panel" mobile isActive={activePanel === 'chat'} />
            </TUIPopup>
            <TUIPopup
              open={activePanel === 'participants'}
              height="84%"
              title={t('Participants.PanelCount', { count: participantCount })}
              onUpdateOpen={(open) => {
                if (!open) {
                  closePanel('participants');
                }
              }}
            >
              <ParticipantListMobile contactList={uiConfig.contactList} className="conference-mobile-panel" />
            </TUIPopup>
            <TUIPopup
              open={activePanel === 'transcript'}
              height="84%"
              title={t('AITools.RealtimeMessageList')}
              onUpdateOpen={(open) => {
                if (!open) {
                  closePanel('transcript');
                }
              }}
            >
              <TranscriptListMobile
                className="conference-mobile-panel"
                onOpenSettings={() => setCaptionSettingsOpen(true)}
              />
            </TUIPopup>
            <TUIPopup
              open={activePanel === 'minutes'}
              height="78%"
              title={t('Summary.InMeetingTitle')}
              onUpdateOpen={(open) => {
                if (!open) {
                  closePanel('minutes');
                }
              }}
            >
              <LiveSummary className="conference-mobile-panel" mobile />
            </TUIPopup>
            <CaptionSettingsMobile open={captionSettingsOpen} onClose={() => setCaptionSettingsOpen(false)} />

            <SettingsDialogMobile
              open={settingsOpen}
              qualityMonitor={ConferenceQualityMonitor}
              onClose={() => setSettingsOpen(false)}
            />
          </>
        )}

        {loadingKey && (
          <div className="conference-mobile-join-loading">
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
          onClose={cancelPassword}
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
            <p className="conference-mobile-join-error">
              {t(passwordErrorKey)}
            </p>
          )}
        </TUIDialog>
      </div>
    </RoomKitProvider>
  );
}

export default ConferenceViewMobile;
