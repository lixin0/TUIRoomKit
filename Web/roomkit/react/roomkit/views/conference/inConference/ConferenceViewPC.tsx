import { roomKitState, useRoomKitState } from '../../../core/useRoomKitState';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { VideoStreamType, useLoginStore, useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-react/room';
import {
  IconMembers,
  IconChat,
  IconSpeechToText,
  IconMinutes,
  IconPhone,
  IconPipEmpty,
  RoomKitProvider,
  TUIAvatar,
  TUIButton,
  TUIDialog,
  TUIInput,
  TUILoading,
  TUIMessageBox,
  TUIPopover,
  TUIWatermark,
  useFullscreen,
} from '../../../base';
import type { RoomKitProviderExpose } from '../../../base';
import type { ElementRef } from '../../../base/headless/types';
import { useI18n } from '../../../i18n';
import { useRoomEntry } from '../../hooks/useRoomEntry';
import {
  AnnotationButton,
  CameraButton,
  CaptionButton,
  CaptionOverlay,
  ChatButtonPC,
  CloudRecordingButtonPC,
  CloudRecordingStatusPC,
  CurrentRoomInfoPC,
  LayoutButton,
  LiveSummary,
  LocalNetworkInfoPC,
  MicButton,
  MiniWindow,
  isPictureInPictureSupported,
  ParticipantButtonPC,
  ParticipantListPC,
  QualityMonitor,
  RoomChat,
  RoomViewPC,
  ScreenShareButton,
  SettingButtonPC,
  SettingsDialogPC,
  SummaryButtonPC,
  SummaryStatusPC,
  TranscriptList,
  TranscriptionStatusPC,
  useASRState,
  useQualityMonitor,
  useSummaryState,
  WhiteboardButton,
  WhiteboardView,
} from '../../../features';
import type { SettingsTab } from '../../../features';
import type { MiniWindowExpose } from '../../../features/MiniWindow/MiniWindow';
import OverflowToolbarPC from '../../../layouts/OverflowToolbarPC';
import RoomSidePanelPC from '../../../layouts/RoomSidePanelPC/RoomSidePanelPC';
import type { RoomSidePanelPCExpose, SidePanelTab } from '../../../layouts/RoomSidePanelPC/RoomSidePanelPC';
import { useStatusOverflow } from '../../../layouts/TopbarStatusButton/useStatusOverflow';
import { useAutoPlayDialog } from './hooks/useAutoPlayDialog';
import { useConferenceSize } from './hooks/useConferenceSize';
import { useRoomExit } from './hooks/useRoomExit';
import { useRoomLayoutState } from './hooks/useRoomLayoutState';
import { useRoomTips } from './hooks/useRoomTips';
import './ConferenceViewPC.scss';

export interface ConferenceViewPCProps {
  /** Accepted so both platform views share one signature; the PC topbar reads the room record. */
  roomName?: string;
  onLeave?: () => void;
  panelSlot?: (scope: { activeId: string | null; opened: string[] }) => ReactNode;
}

function ConferenceQualityMonitor() {
  const metrics = useQualityMonitor();
  return <QualityMonitor {...metrics} />;
}

export function ConferenceViewPC(props: ConferenceViewPCProps) {
  const { onLeave, panelSlot } = props;
  const { t } = useI18n();

  const {
    isEnteringRoom, isPasswordRequired, loadingKey, password, passwordErrorKey, onPasswordInput, submitPassword, cancelPassword,
  } = useRoomEntry();
  const hostRef = useRef<RoomKitProviderExpose | null>(null);
  const rootRef = useMemo<ElementRef>(() => ({
    get current() {
      return hostRef.current?.context.root ?? null;
    },
  }), []);

  const [isStageInPip, setIsStageInPip] = useState(false);
  const [pipPicture, setPipPicture] = useState<HTMLElement | null>(null);
  const { layoutTemplate, stageStream, setLayoutTemplate, handleStreamDoubleClick } = useRoomLayoutState(isStageInPip);
  const reuseStage = stageStream?.streamType === VideoStreamType.Screen;
  const pipTarget = reuseStage && isStageInPip ? pipPicture : null;
  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const stageContentRef = useRef<HTMLDivElement | null>(null);

  /* Keep an active share view mounted in the opener document and move its DOM node into PiP
     so its video and annotation canvases stay intact (matching Vue's <Teleport> behavior). */
  useLayoutEffect(() => {
    const content = stageContentRef.current;
    const host = stageHostRef.current;
    if (!pipTarget || !content) {
      return undefined;
    }
    pipTarget.appendChild(content);
    return () => {
      if (host && content.parentNode !== host) {
        host.appendChild(content);
      }
    };
  }, [pipTarget]);
  const uiConfig = useRoomKitState();
  const ParticipantViewUI = uiConfig.participantViewUI;
  const { currentRoom } = useRoomStore();
  const participantCount = currentRoom?.participantCount ?? 0;
  // Mounted before the join runs, unlike the meeting chrome below, which is what the
  // recording notice inside needs to catch the start event a late joiner receives.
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

  const { loginUserInfo } = useLoginStore();
  const { localParticipant } = useRoomParticipantStore();
  const localUserName = loginUserInfo?.nickname || loginUserInfo?.userID || '';
  const watermarkName = localParticipant?.nameCard || localParticipant?.userName || loginUserInfo?.nickname || '';
  const watermarkUserID = localParticipant?.userID || loginUserInfo?.userID || '';
  const watermarkText = watermarkName && watermarkUserID && watermarkName !== watermarkUserID
    ? `${watermarkName} ${watermarkUserID}`
    : (watermarkName || watermarkUserID);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('audio');

  function openSettings(tab: SettingsTab = 'audio') {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }

  const { size } = useConferenceSize(rootRef);
  const { fullscreen, toggle: toggleFullscreen } = useFullscreen(rootRef);

  const miniViewRef = useRef<MiniWindowExpose | null>(null);
  // While the meeting plays in the system window, the stage gives way to a placeholder so the
  // two never show the same picture side by side.
  // Without Document PiP there is nowhere useful to minimize to, so the menu entry stays hidden.
  const [pipSupported] = useState(() => isPictureInPictureSupported());

  const { isCaptionShown } = useASRState();
  const { isSummaryOn } = useSummaryState();

  const PANEL_TABS: SidePanelTab[] = [
    { id: 'chat', label: t('Room.ChatPanel'), icon: IconChat },
    { id: 'participants', label: t('Participants.PanelCount', { count: participantCount }), icon: IconMembers },
    { id: 'transcript', label: t('AITools.RealtimeMessageList'), icon: IconSpeechToText },
    { id: 'minutes', label: t('Summary.InMeetingTitle'), icon: IconMinutes },
  ];

  const topbarLeftRef = useRef<HTMLDivElement | null>(null);
  const topbarRightRef = useRef<HTMLDivElement | null>(null);
  const statusCompact = useStatusOverflow(() => topbarLeftRef.current, () => topbarRightRef.current);

  const sidePanelRef = useRef<RoomSidePanelPCExpose | null>(null);
  const [openedPanels, setOpenedPanels] = useState<string[]>([]);
  const [activePanel, setActivePanel] = useState<string | null>(null);

  useEffect(() => {
    if (!isSummaryOn) {
      sidePanelRef.current?.close('minutes');
    }
  }, [isSummaryOn]);

  function toggleMinutesPanel(open: boolean) {
    if (open) {
      sidePanelRef.current?.open('minutes');
      return;
    }
    sidePanelRef.current?.close('minutes');
  }

  function renderPanels(activeId: string | null): ReactNode {
    if (panelSlot) {
      return panelSlot({ activeId, opened: openedPanels });
    }
    return (
      <>
        {openedPanels.includes('chat') && (
          <RoomChat
            style={{ display: activeId === 'chat' ? undefined : 'none' }}
            isActive={activeId === 'chat'}
          />
        )}
        {openedPanels.includes('participants') && (
          <ParticipantListPC
            contactList={uiConfig.contactList}
            style={{ display: activeId === 'participants' ? undefined : 'none' }}
          />
        )}
        {openedPanels.includes('transcript') && (
          <TranscriptList
            style={{ display: activeId === 'transcript' ? undefined : 'none' }}
          />
        )}
        {openedPanels.includes('minutes') && (
          <div style={{ display: activeId === 'minutes' ? undefined : 'none', height: '100%' }}>
            <LiveSummary />
          </div>
        )}
      </>
    );
  }

  return (
    <RoomKitProvider ref={hostRef} className="conference-root">
      <div className="conference-view">
        {!isEnteringRoom && (
          <>
            <header className="conference-topbar">
              <div ref={topbarLeftRef} className="conference-topbar-left">
                <CurrentRoomInfoPC shareLink={uiConfig.shareLink} narrow={size === 'thin'} />
                <LocalNetworkInfoPC />
                <CloudRecordingStatusPC compact={statusCompact} />
                {uiConfig.widgetVisible.SummaryWidget !== false && (
                  <SummaryStatusPC compact={statusCompact} />
                )}
                {uiConfig.widgetVisible.AIToolsWidget !== false && (
                  <TranscriptionStatusPC compact={statusCompact} />
                )}
              </div>

              <div ref={topbarRightRef} className="conference-topbar-right">
                <LayoutButton layoutTemplate={layoutTemplate} onUpdateLayoutTemplate={setLayoutTemplate} />
                {localUserName && (
                  <div className="conference-user">
                    <TUIAvatar size={20} src={loginUserInfo?.avatarURL} alt={localUserName} />
                    <span className="conference-user-name" title={localUserName}>{localUserName}</span>
                  </div>
                )}
              </div>
            </header>

            <main className="conference-body">
              <section className={['conference-stage', size === 'wide' && openedPanels.length > 0 ? 'conference-stage-docked' : ''].filter(Boolean).join(' ')}>
                {/* Keep an active share view mounted and move it into PiP so its video and annotation canvases stay intact. */}
                {(!isStageInPip || reuseStage) && (
                  <div
                    ref={stageHostRef}
                    className={isStageInPip ? 'conference-stage-pip-host' : 'conference-stage-view'}
                    aria-hidden={isStageInPip || undefined}
                  >
                    <div ref={stageContentRef} className="conference-stage-content">
                      <TUIWatermark content={watermarkText}>
                        <RoomViewPC
                          layoutTemplate={layoutTemplate}
                          stageStream={stageStream}
                          hideActions={isStageInPip}
                          hideOverlay={Boolean(ParticipantViewUI)}
                          onStreamDoubleClick={handleStreamDoubleClick}
                          participantViewUISlot={({ participant, streamType, tileRole }) => (
                            <>
                              <WhiteboardView participant={participant} streamType={streamType} />
                              {ParticipantViewUI && <ParticipantViewUI participant={participant} streamType={streamType} />}
                              {/* A thumbnail is read-only. Only the stage offers annotation controls. */}
                              {tileRole === 'stage' && !isStageInPip && (
                                <div className="conference-share-actions">
                                  {uiConfig.widgetVisible.AnnotationWidget !== false && <AnnotationButton participant={participant} streamType={streamType} />}
                                </div>
                              )}
                            </>
                          )}
                        />
                      </TUIWatermark>
                    </div>
                  </div>
                )}
                {isStageInPip && (
                  <div className="conference-pip-holder">
                    <IconPipEmpty className="conference-pip-holder-art" />
                    <div className="conference-pip-holder-title">{t('Room.PipHolderTitle')}</div>
                    <div className="conference-pip-holder-desc">{t('Room.PipHolderDesc')}</div>
                    <TUIButton className="conference-pip-holder-back" variant="ghost" onClick={() => miniViewRef.current?.restore()}>
                      {t('Room.PipBringBack')}
                    </TUIButton>
                  </div>
                )}
                {isCaptionShown && (
                  <CaptionOverlay
                    transcriptOpen={activePanel === 'transcript'}
                    onToggleTranscript={() => sidePanelRef.current?.toggle('transcript')}
                  />
                )}

                <div className="conference-toolbar">
                  {uiConfig.widgetVisible.MicWidget !== false && <MicButton />}
                  {uiConfig.widgetVisible.CameraWidget !== false && <CameraButton onOpenSetting={openSettings} />}

                  <OverflowToolbarPC
                    className="conference-toolbar-overflow"
                    fullscreen={fullscreen}
                    minimizable={pipSupported}
                    onMinimize={() => miniViewRef.current?.minimize()}
                    onFullscreen={toggleFullscreen}
                  >
                    {uiConfig.widgetVisible.MemberWidget !== false && (
                      <ParticipantButtonPC
                        active={openedPanels.includes('participants')}
                        onClick={() => sidePanelRef.current?.toggle('participants')}
                      />
                    )}
                    {uiConfig.widgetVisible.RoomChatWidget !== false && (
                      <ChatButtonPC
                        active={openedPanels.includes('chat')}
                        isChatActive={activePanel === 'chat'}
                        onClick={() => sidePanelRef.current?.toggle('chat')}
                      />
                    )}
                    {uiConfig.widgetVisible.ScreenShareWidget !== false && (
                      <ScreenShareButton beforeStart={() => roomKitState.runInterceptors('startScreenShare')}>
                        {uiConfig.widgetVisible.WhiteboardWidget !== false && <WhiteboardButton />}
                      </ScreenShareButton>
                    )}
                    {uiConfig.widgetVisible.RecordingWidget !== false && <CloudRecordingButtonPC />}
                    {uiConfig.widgetVisible.SummaryWidget !== false && (
                      <SummaryButtonPC
                        active={openedPanels.includes('minutes')}
                        panelOpen={activePanel === 'minutes'}
                        onTogglePanel={toggleMinutesPanel}
                      />
                    )}
                    {uiConfig.widgetVisible.AIToolsWidget !== false && (
                      <CaptionButton
                        active={openedPanels.includes('transcript')}
                        transcriptOpen={activePanel === 'transcript'}
                        onToggleTranscript={() => sidePanelRef.current?.toggle('transcript')}
                      />
                    )}
                    {uiConfig.widgetVisible.SettingsWidget !== false && <SettingButtonPC active={settingsOpen} onClick={() => openSettings()} />}
                  </OverflowToolbarPC>

                  {uiConfig.widgetVisible.LeaveRoomWidget !== false && (
                    <TUIPopover
                      open={leaveMenuOpen}
                      disabled={!canEndRoom}
                      placement="top-end"
                      offset={14}
                      padded={false}
                      showArrow
                      onUpdateOpen={setLeaveMenuOpen}
                      contentSlot={(
                        <div className="conference-leave-menu" role="menu">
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
                        className={['conference-leave', leaveMenuOpen ? 'is-open' : ''].filter(Boolean).join(' ')}
                        variant="danger"
                        aria-label={leaveMenuOpen ? t('Room.Cancel') : t('Room.Leave')}
                        aria-haspopup={canEndRoom ? 'menu' : undefined}
                        aria-expanded={canEndRoom ? leaveMenuOpen : undefined}
                        onClick={() => {
                          if (!canEndRoom) {
                            void exit('leave');
                          }
                        }}
                        iconSlot={leaveMenuOpen ? undefined : <IconPhone className="conference-leave-icon" size={22} />}
                      >
                        {leaveMenuOpen ? t('Room.Cancel') : null}
                      </TUIButton>
                    </TUIPopover>
                  )}
                </div>
              </section>

              <RoomSidePanelPC
                ref={sidePanelRef}
                className={[
                  'conference-side-panel',
                  size !== 'wide' ? 'conference-side-panel-floating' : '',
                  !openedPanels.length ? 'is-closed' : '',
                ].filter(Boolean).join(' ')}
                tabs={PANEL_TABS}
                opened={openedPanels}
                activeId={activePanel}
                onUpdateOpened={setOpenedPanels}
                onUpdateActiveId={setActivePanel}
              >
                {({ activeId }) => renderPanels(activeId)}
              </RoomSidePanelPC>
            </main>

            <SettingsDialogPC
              open={settingsOpen}
              activeTab={settingsTab}
              qualityMonitor={ConferenceQualityMonitor}
              onSelect={setSettingsTab}
              onClose={() => setSettingsOpen(false)}
            />

            <MiniWindow
              ref={miniViewRef}
              reuseStage={reuseStage}
              onPipChange={setIsStageInPip}
              onPictureChange={setPipPicture}
            />
          </>
        )}

        {loadingKey && (
          <div className="conference-join-loading">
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
            <p className="conference-join-error">
              {t(passwordErrorKey)}
            </p>
          )}
        </TUIDialog>
      </div>
    </RoomKitProvider>
  );
}

export default ConferenceViewPC;
