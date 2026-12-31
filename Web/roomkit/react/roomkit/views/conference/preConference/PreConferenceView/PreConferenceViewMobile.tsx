import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import {
  DeviceError,
  DeviceType,
  MirrorType,
  useDeviceStore,
  useLoginStore,
} from 'tuikit-atomicx-react/room';
import {
  IconCam,
  IconCamOff,
  IconChevron,
  IconFlipCamera,
  IconHash,
  IconLogin,
  IconMicOff,
  IconRefresh,
  TUIAvatar,
  TUIButton,
  TUIInput,
  TUIMessageBox,
  TUIPopup,
  TUIToast,
  useI18n,
} from '../../../../base';
import MicLevelIcon from '../../../../features/Device/MicButton/MicLevelIcon';
import HistoryRoomDetailMobile from '../../../../features/HistoryRoom/HistoryRoomDetail/HistoryRoomDetailMobile';
import type { HistoryRoomDetailMobileHandle } from '../../../../features/HistoryRoom/HistoryRoomDetail/HistoryRoomDetailMobile';
import MeetingDetailMobile from '../../../../features/Schedule/ScheduledListMobile/MeetingDetailMobile';
import ProfileUserId from './ProfileUserId';
import ScheduledListMobile from '../../../../features/Schedule/ScheduledListMobile/ScheduledListMobile';
import SummaryNotice from '../../../../features/Summary/Summary/SummaryNotice';
import { useDeviceFault } from '../../../../features/Device/useDeviceFault';
import { useSummaryState } from '../../../../features/Summary/useSummaryState';
import './PreConferenceViewMobile.scss';

const MIC_TEST_INTERVAL = 200;
const JOIN_FOCUS_DELAY_MS = 320;
const DETAIL_MS = 320;

export interface PreConferenceViewMobileProps {
  className?: string;
  /** Prefills the join input and opens it, for example from an invite link. */
  defaultRoomID?: string;
  /** Shows the return-to-meeting prompt for this room. */
  resumeRoomID?: string;
  onCreate?: () => void;
  onJoin?: (roomID: string, password?: string) => void;
  onLogout?: () => void;
  onResumeDismiss?: () => void;
}

function DetailLayer(props: { open: boolean; children: ReactNode }) {
  const { open, children } = props;
  const [mounted, setMounted] = useState(false);
  const [motionClass, setMotionClass] = useState('');
  const mountedRef = useRef(false);

  useEffect(() => {
    if (open) {
      mountedRef.current = true;
      setMounted(true);
      setMotionClass('pre-detail-enter-from pre-detail-enter-active');
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => {
          setMotionClass('pre-detail-enter-to pre-detail-enter-active');
        });
      });
      return () => {
        cancelAnimationFrame(outer);
        if (inner) {
          cancelAnimationFrame(inner);
        }
      };
    }
    if (!mountedRef.current) {
      return undefined;
    }
    setMotionClass('pre-detail-leave-active');
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        setMotionClass('pre-detail-leave-active pre-detail-leave-to');
      });
    });
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => {
      mountedRef.current = false;
      setMounted(false);
      setMotionClass('');
    }, reduce ? 0 : DETAIL_MS);
    return () => {
      cancelAnimationFrame(outer);
      if (inner) {
        cancelAnimationFrame(inner);
      }
      window.clearTimeout(timer);
    };
  }, [open]);

  if (!mounted) {
    return null;
  }
  return (
    <div className={['pre-detail', motionClass].filter(Boolean).join(' ')}>
      {children}
    </div>
  );
}

export function PreConferenceViewMobile(props: PreConferenceViewMobileProps) {
  const {
    className,
    defaultRoomID,
    resumeRoomID,
    onCreate,
    onJoin,
    onLogout,
    onResumeDismiss,
  } = props;
  const { t } = useI18n();
  const { loginUserInfo } = useLoginStore();
  const { summaryRecord, summaryView } = useSummaryState();
  const displayUserName = loginUserInfo?.nickname || loginUserInfo?.userID || '';
  const displayAvatarUrl = loginUserInfo?.avatarURL || '';

  const showRefreshReturn = Boolean(resumeRoomID);
  const [roomInput, setRoomInput] = useState(defaultRoomID || '');
  const [joinOpen, setJoinOpen] = useState(Boolean(defaultRoomID));

  function dismissRefreshReturn() {
    setRoomInput('');
    setJoinOpen(false);
    onResumeDismiss?.();
  }

  const [isCameraTestLoading, setIsCameraTestLoading] = useState(false);
  const {
    isMicrophoneTesting,
    isCameraTesting,
    isFrontCamera,
    localMirrorType,
    microphoneLastError,
    cameraLastError,
    getMicrophoneList,
    getCameraList,
    startMicrophoneTest,
    stopMicrophoneTest,
    startCameraTest,
    stopCameraTest,
    switchCamera,
    switchMirror,
  } = useDeviceStore();
  const { handleDeviceError, clearDeviceFault, microphoneFault, cameraFault } = useDeviceFault();

  const hasMicrophoneError = microphoneLastError !== DeviceError.NoError || !!microphoneFault;
  const hasCameraError = cameraLastError !== DeviceError.NoError || !!cameraFault;
  // The back camera never mirrors; the front camera's saved setting comes back on
  // the return trip. Seeded once, matching the Vue component's `let` initialization.
  const frontCameraMirrorRef = useRef(
    isFrontCamera ? localMirrorType : MirrorType.Auto,
  );

  const [cameraStarting, setCameraStarting] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailRoomID, setDetailRoomID] = useState('');
  const [historyRoomOpen, setHistoryRoomOpen] = useState(false);
  const historyRoomDetailRef = useRef<HistoryRoomDetailMobileHandle | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const joinExpandRef = useRef<HTMLDivElement | null>(null);
  const joinFocusTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const showVideo = isCameraTesting || cameraStarting;
  const historyRoomOpenRef = useRef(historyRoomOpen);
  historyRoomOpenRef.current = historyRoomOpen;

  useEffect(() => {
    if (isCameraTesting) {
      setCameraStarting(false);
    }
  }, [isCameraTesting]);

  useEffect(() => {
    function onKeydown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !historyRoomOpenRef.current && !historyRoomDetailRef.current?.isActive) {
        setProfileOpen(false);
        setDetailOpen(false);
      }
    }
    document.addEventListener('keydown', onKeydown);
    getMicrophoneList().catch(() => {});
    getCameraList().catch(() => {});
    startCameraPreview().catch(() => {});
    startMicrophonePreview().catch(() => {});
    return () => {
      document.removeEventListener('keydown', onKeydown);
      clearTimeout(joinFocusTimerRef.current);
      stopMicrophoneTest().catch(() => {});
      stopCameraTest().catch(() => {});
    };
    // Device list and test teardown run once, matching the Vue mount hooks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startMicrophonePreview() {
    try {
      await startMicrophoneTest({ interval: MIC_TEST_INTERVAL });
      clearDeviceFault(DeviceType.Microphone);
    } catch (error) {
      await handleDeviceError(DeviceType.Microphone, error);
    }
  }

  async function startCameraPreview() {
    flushSync(() => {
      setCameraStarting(true);
    });
    try {
      if (!previewRef.current) {
        setCameraStarting(false);
        return;
      }
      setIsCameraTestLoading(true);
      try {
        await startCameraTest({ view: previewRef.current });
      } finally {
        setIsCameraTestLoading(false);
      }
      clearDeviceFault(DeviceType.Camera);
    } catch (error) {
      setCameraStarting(false);
      await handleDeviceError(DeviceType.Camera, error);
    }
  }

  async function toggleMicrophone() {
    if (isMicrophoneTesting) {
      await stopMicrophoneTest().catch(() => {});
      return;
    }
    await startMicrophonePreview();
  }

  async function toggleCamera() {
    if (isCameraTestLoading) {
      return;
    }
    if (isCameraTesting) {
      setCameraStarting(false);
      await stopCameraTest().catch(() => {});
      return;
    }
    await startCameraPreview();
  }

  async function flipCamera() {
    // Vue re-reads isFrontCamera after the switch inside the await; the captured
    // pre-switch value is the stable equivalent here.
    const wasFront = isFrontCamera;
    await switchCamera(!wasFront ? 'camera_front' : 'camera_back');
    if (!wasFront) {
      await switchMirror({ mirror: frontCameraMirrorRef.current });
      return;
    }
    frontCameraMirrorRef.current = localMirrorType;
    await switchMirror({ mirror: MirrorType.Disable });
  }

  function toggleJoin() {
    const next = !joinOpen;
    setJoinOpen(next);
    clearTimeout(joinFocusTimerRef.current);
    if (next) {
      joinFocusTimerRef.current = setTimeout(() => {
        const input = joinExpandRef.current?.querySelector('input');
        if (input instanceof HTMLInputElement) {
          input.focus();
        }
      }, JOIN_FOCUS_DELAY_MS);
    }
  }

  function onRoomID(value: string | number | null) {
    setRoomInput(String(value ?? ''));
  }

  function submitJoin() {
    const id = String(roomInput ?? '').trim();
    if (!id) {
      TUIToast.info(t('Preconference.EmptyRoomID'));
      return;
    }
    if (!/^\d+$/.test(id)) {
      TUIToast.info(t('Preconference.InvalidRoomID'));
      return;
    }
    onJoin?.(id);
  }

  function openDetail(id: string) {
    historyRoomDetailRef.current?.close();
    setDetailRoomID(id);
    setDetailOpen(true);
  }

  function openHistoryRoom() {
    setDetailOpen(false);
    setHistoryRoomOpen(true);
  }

  function openSummaryHistoryRoom() {
    const recordId = summaryRecord?.id;
    if (recordId) {
      setDetailOpen(false);
      historyRoomDetailRef.current?.openDetail(recordId);
    }
  }

  function onProfileKeydown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return;
    }
    event.preventDefault();
    setProfileOpen(open => !open);
  }

  async function logout() {
    setProfileOpen(false);
    const confirmed = await TUIMessageBox.confirm({
      title: t('Preconference.Logout'),
      message: t('Preconference.LogoutConfirm'),
      confirmText: t('Preconference.Logout'),
      cancelText: t('Cancel'),
      closable: false,
    });
    if (confirmed) {
      historyRoomDetailRef.current?.close();
      onLogout?.();
    }
  }

  return (
    <div className={['preconference-mobile', className].filter(Boolean).join(' ')}>
      <header className="pre-topbar">
        <div
          className="pre-profile"
          role="button"
          tabIndex={0}
          aria-haspopup="dialog"
          aria-label={displayUserName || t('Preconference.AvatarFallback')}
          aria-expanded={profileOpen}
          onClick={() => setProfileOpen(open => !open)}
          onKeyDown={onProfileKeydown}
        >
          <span className="pre-avatar-btn">
            <TUIAvatar
              size={32}
              src={displayAvatarUrl}
              alt={displayUserName || t('Preconference.AvatarFallback')}
            />
          </span>
          <h2 className="pre-user-name" title={displayUserName}>
            {displayUserName}
          </h2>
        </div>
      </header>

      <div className="pre-body">
        <div
          className={['pre-preview', isCameraTesting ? 'is-on' : ''].filter(Boolean).join(' ')}
          aria-label={t('Preconference.PreviewRegion')}
        >
          <div
            className="pre-preview-avatar"
            style={{ display: isCameraTesting ? 'none' : undefined }}
          >
            <TUIAvatar
              size={56}
              src={displayAvatarUrl}
              alt={displayUserName || t('Preconference.AvatarFallback')}
            />
          </div>
          <div
            ref={previewRef}
            className="pre-preview-video"
            style={{ display: showVideo ? undefined : 'none' }}
          />
          {isCameraTesting && (
            <button
              type="button"
              className="pre-flip-camera"
              aria-label={t('Device.FlipCamera')}
              onClick={() => {
                flipCamera().catch(() => {});
              }}
            >
              <IconFlipCamera size={16} />
            </button>
          )}
          <span className="pre-name-tag">
            <span className="pre-name-tag-text">
              {displayUserName || t('Preconference.PreviewFallbackName')}
            </span>
          </span>
          <div className="pre-controls">
            <button
              type="button"
              className={['pre-media-btn', isMicrophoneTesting ? '' : 'is-off'].filter(Boolean).join(' ')}
              aria-pressed={isMicrophoneTesting}
              aria-label={isMicrophoneTesting ? t('Device.MicClose') : t('Device.MicOpen')}
              onClick={() => {
                toggleMicrophone().catch(() => {});
              }}
            >
              <span className="pre-media-icon">
                {isMicrophoneTesting ? <MicLevelIcon size={16} /> : <IconMicOff size={16} />}
                {hasMicrophoneError && <span className="pre-media-fault">!</span>}
              </span>
            </button>
            <button
              type="button"
              className={['pre-media-btn', isCameraTesting ? '' : 'is-off'].filter(Boolean).join(' ')}
              disabled={isCameraTestLoading}
              aria-pressed={isCameraTesting}
              aria-label={isCameraTesting ? t('Device.CamClose') : t('Device.CamOpen')}
              onClick={() => {
                toggleCamera().catch(() => {});
              }}
            >
              <span className="pre-media-icon">
                {isCameraTesting ? <IconCam size={16} /> : <IconCamOff size={16} />}
                {hasCameraError && <span className="pre-media-fault">!</span>}
              </span>
            </button>
          </div>
        </div>

        <div className="pre-actions">
          {showRefreshReturn
            ? (
              <section className="pre-return" aria-label={t('RefreshReturn.Title')}>
                <div className="pre-return-icon" aria-hidden="true">
                  <IconRefresh size={18} />
                </div>
                <div className="pre-return-text">
                  <div className="pre-return-title">
                    {t('RefreshReturn.Title')}
                  </div>
                  <div className="pre-return-sub">
                    {t('RefreshReturn.Still')}
                  </div>
                </div>
                <div className="pre-return-actions">
                  <button
                    type="button"
                    className="pre-return-btn"
                    onClick={dismissRefreshReturn}
                  >
                    {t('RefreshReturn.Cancel')}
                  </button>
                  <button
                    type="button"
                    className="pre-return-btn is-primary"
                    onClick={() => onJoin?.(resumeRoomID!)}
                  >
                    {t('RefreshReturn.Confirm')}
                  </button>
                </div>
              </section>
            )
            : (
              <>
                <button
                  type="button"
                  className="pre-action-card is-primary"
                  onClick={() => onCreate?.()}
                >
                  <div className="pre-action-icon">
                    <IconCam size={18} />
                  </div>
                  <div className="pre-action-text">
                    <div className="pre-action-title">
                      {t('Preconference.CreateTitle')}
                    </div>
                    <div className="pre-action-sub">
                      {t('Preconference.CreateSub')}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  className={['pre-action-card', joinOpen ? 'is-primary' : ''].filter(Boolean).join(' ')}
                  aria-expanded={joinOpen}
                  onClick={toggleJoin}
                >
                  <div className="pre-action-icon">
                    <IconLogin size={18} />
                  </div>
                  <div className="pre-action-text">
                    <div className="pre-action-title">
                      {t('Preconference.Join')}
                    </div>
                    <div className="pre-action-sub">
                      {t('Preconference.JoinSub')}
                    </div>
                  </div>
                </button>
              </>
            )}
        </div>

        <div
          ref={joinExpandRef}
          className={['pre-join-expand', joinOpen ? 'is-open' : ''].filter(Boolean).join(' ')}
          style={{ display: showRefreshReturn ? 'none' : undefined }}
        >
          <TUIInput
            className="pre-join-input"
            type="number"
            size="lg"
            maxlength={9}
            modelValue={roomInput}
            placeholder={t('Preconference.RoomIDPlaceholder')}
            aria-label={t('Preconference.RoomIDLabel')}
            onUpdateModelValue={onRoomID}
            onEnter={submitJoin}
            prefixSlot={<IconHash size={14} />}
          />
          <TUIButton
            className="pre-join-btn"
            variant="primary"
            onClick={submitJoin}
          >
            {t('RoomEntry.Join')}
          </TUIButton>
        </div>

        <section className="recent">
          <div className="recent-label">
            <span>{t('Preconference.RecentMeetings')}</span>
            <button
              type="button"
              className="recent-history-room-btn"
              onClick={openHistoryRoom}
            >
              <span>{t('HistoryRoom.Title')}</span>
              <IconChevron className="recent-history-room-chevron" size={14} />
            </button>
          </div>
          <ScheduledListMobile onJoin={onJoin} onDetail={openDetail} />
        </section>
      </div>

      <DetailLayer open={detailOpen}>
        <MeetingDetailMobile
          roomID={detailRoomID}
          onBack={() => setDetailOpen(false)}
          onJoin={onJoin}
          onCancelled={() => setDetailOpen(false)}
        />
      </DetailLayer>

      <HistoryRoomDetailMobile
        ref={historyRoomDetailRef}
        open={historyRoomOpen}
        onUpdateOpen={setHistoryRoomOpen}
      />

      <TUIPopup open={profileOpen} height="auto" onUpdateOpen={setProfileOpen}>
        <div className="profile-sheet-body">
          {loginUserInfo?.userID && (
            <ProfileUserId className="profile-sheet-uid" userID={loginUserInfo.userID} size="lg" />
          )}
          <button
            type="button"
            className="profile-sheet-logout"
            onClick={() => {
              void logout();
            }}
          >
            {t('Preconference.Logout')}
          </button>
        </div>
      </TUIPopup>
      {summaryRecord && summaryView === 'notice' ? (
        <SummaryNotice onView={openSummaryHistoryRoom} />
      ) : null}
    </div>
  );
}

export default PreConferenceViewMobile;
