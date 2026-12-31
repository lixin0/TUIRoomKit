import { forwardRef, useCallback, useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { DeviceStatus, useDeviceStore } from 'tuikit-atomicx-react/room';
import { IconRestore, OVERLAY_CONTEXT_KEY, useUIConfig } from '../../base';
import { useI18n } from '../../i18n';
import { RoomLayoutTemplate } from '../RoomView/layoutRules';
import ToolbarButtonPC from '../../layouts/ToolbarButtonPC/ToolbarButtonPC';
import CameraButton from '../Device/CameraButton/index';
import MicButton from '../Device/MicButton/index';
import RoomViewPC from '../RoomView/RoomViewPC/RoomViewPC';
import { useSingleStageStream } from '../RoomView/useParticipantStreams';
import WhiteboardView from '../Whiteboard/WhiteboardView/WhiteboardView';
import { useMiniWindow } from './useMiniWindow';
import type { MinimizeOptions } from './useMiniWindow';
import './MiniWindow.scss';

export interface MiniWindowExpose {
  minimize: (options?: MinimizeOptions) => Promise<void>;
  restore: () => void;
  dismissAuto: () => void;
}

export interface MiniWindowProps {
  /** Reuse the conference stage's mounted share view in PiP instead of mounting a new one. */
  reuseStage?: boolean;
  /** The scene swaps its stage for a placeholder while the meeting plays in the system window. */
  onPipChange?: (isPip: boolean) => void;
  /** Reports the picture container element so the host can move its active share stage into PiP. */
  onPictureChange?: (element: HTMLElement | null) => void;
}

export const MiniWindow = forwardRef<MiniWindowExpose, MiniWindowProps>(({
  reuseStage = false,
  onPipChange,
  onPictureChange,
}, ref) => {
  const { t } = useI18n();
  const { uiConfig } = useUIConfig();
  const { stageStream } = useSingleStageStream();
  /* The picture-in-picture document needs the opener's theme carrier copied onto its
     mount point, and the provider already holds that element. */
  const overlay = useContext(OVERLAY_CONTEXT_KEY);
  const { screenStatus } = useDeviceStore();
  const { minimized, container, minimize, restore, dismissAuto } = useMiniWindow(
    overlay?.root ?? null,
  );
  const isPip = Boolean(container);
  const { theme } = uiConfig;

  const minimizeRef = useRef(minimize);
  minimizeRef.current = minimize;

  /* A local screen share moves the meeting into the mini window, so the user can work in the
     shared app and still see the room. Ending the share closes it only if the share opened it. */
  const isScreenSharing = screenStatus === DeviceStatus.On;
  const wasScreenSharingRef = useRef(isScreenSharing);
  useEffect(() => {
    if (wasScreenSharingRef.current === isScreenSharing) {
      return;
    }
    wasScreenSharingRef.current = isScreenSharing;
    if (isScreenSharing) {
      void minimizeRef.current({ auto: true });
    } else {
      dismissAuto();
    }
  }, [isScreenSharing, dismissAuto]);

  useEffect(() => {
    onPipChange?.(isPip);
  }, [isPip, onPipChange]);

  const pictureSlotRef = useRef<HTMLDivElement | null>(null);
  const pictureHostRef = useRef<HTMLDivElement | null>(null);
  const pictureContentRef = useRef<HTMLDivElement | null>(null);
  const onPictureChangeRef = useRef(onPictureChange);
  onPictureChangeRef.current = onPictureChange;

  const setPictureSlot = useCallback((element: HTMLDivElement | null) => {
    pictureSlotRef.current = element;
    onPictureChangeRef.current?.(element);
  }, []);

  /* Keep RoomViewPC created in the opener document so its video container stays an
     instance of window.HTMLElement (required by AtomicEngine / TRTC), then move the
     DOM subtree into the PiP picture slot — matching Vue's <Teleport> behavior. */
  useLayoutEffect(() => {
    const slot = pictureSlotRef.current;
    const content = pictureContentRef.current;
    const host = pictureHostRef.current;
    if (!minimized || !isPip || reuseStage || !slot || !content) {
      return undefined;
    }
    slot.appendChild(content);
    return () => {
      if (host && content.parentNode !== host) {
        host.appendChild(content);
      }
    };
  }, [minimized, isPip, reuseStage, container]);

  useImperativeHandle(ref, () => ({ minimize, restore, dismissAuto }));

  if (!minimized) {
    return null;
  }

  const pictureView = !reuseStage ? (
    /* Info only: the tile chrome reads at this size, its more menu does not. */
    <RoomViewPC
      layoutTemplate={RoomLayoutTemplate.SingleLayout}
      stageStream={stageStream}
      hideActions
      participantViewUISlot={({ participant, streamType }) => (
        <WhiteboardView participant={participant} streamType={streamType} />
      )}
    />
  ) : null;

  const node = (
    <div
      className={['rk-root mini-window', isPip ? 'mini-window-pip' : 'mini-window-floating'].join(' ')}
      data-rk-theme={theme}
    >
      <div ref={setPictureSlot} className="mini-window-picture">
        {!isPip && pictureView}
      </div>

      <div className="mini-window-controls">
        <MicButton hideMenu />
        <CameraButton hideMenu />
        <span className="mini-window-divider" />
        <ToolbarButtonPC
          label={t('Room.MiniRestore')}
          icon={IconRestore}
          onClick={restore}
        />
      </div>
    </div>
  );

  if (isPip && container) {
    return (
      <>
        {createPortal(node, container)}
        {!reuseStage && (
          <div ref={pictureHostRef} className="mini-window-picture-host" aria-hidden="true">
            <div ref={pictureContentRef} className="mini-window-picture-content">
              {pictureView}
            </div>
          </div>
        )}
      </>
    );
  }

  return node;
});

MiniWindow.displayName = 'MiniWindow';

export default MiniWindow;
