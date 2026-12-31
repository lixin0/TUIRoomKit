import { useEffect, useRef, useState } from 'react';
import { useDeviceStore } from 'tuikit-atomicx-react/room';
import TRTCCloud from 'trtc-cloud-js-sdk';
import { IconClose, IconVirtualBg, TUIToast } from '../../../base';
import { t, useI18n } from '../../../i18n';
import backdrop from './assets/backdrop.jpeg';
import cafe from './assets/cafe.jpeg';
import classroom from './assets/classroom.jpeg';
import cityscape from './assets/cityscape.jpeg';
import lectureHall from './assets/lecture-hall.jpeg';
import library from './assets/library.jpeg';
import livingRoom from './assets/living-room.jpeg';
import mathClassroom from './assets/math-classroom.jpeg';
import meetingRoom from './assets/meeting-room.jpeg';
import readingCorner from './assets/reading-corner.jpeg';
import scienceLab from './assets/science-lab.jpeg';
import studyRoom from './assets/study-room.jpeg';
import {
  applyVirtualBackground,
  cachedBackgroundImage,
  createDefaultBackgroundOptions,
  ERR_VIRTUAL_BACKGROUND_PACKAGE_REQUIRED,
  recalledBackgroundId,
  resolveBackgroundImagePath,
  resolveSelectedBackgroundId,
  toVirtualBackgroundParams,
  VIRTUAL_BACKGROUND_ASSETS_PATH,
} from './virtualBackground';
import type { BackgroundOption, BackgroundPhoto, VirtualBackgroundParams } from './virtualBackground';
import './VirtualBackgroundSettings.scss';

type RTCEvents = {
  on: (event: string, listener: (code: number) => void) => void;
  off: (event: string, listener: (code: number) => void) => void;
};

let virtualBackgroundConfig: VirtualBackgroundParams | undefined;

export interface VirtualBackgroundSettingsProps {
  previewReady?: boolean;
  /** Narrow column: 3-up tiles with an 8px gutter. The settings dialog stays 5-up. */
  compact?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/** One photo set for every scene: the conference mock set plus the classroom set. */
const BACKGROUND_PHOTOS: BackgroundPhoto[] = [
  { id: 'g1', imagePath: meetingRoom },
  { id: 'g2', imagePath: cafe },
  { id: 'g3', imagePath: cityscape },
  { id: 'g4', imagePath: livingRoom },
  { id: 'g5', imagePath: classroom },
  { id: 'g6', imagePath: backdrop },
  { id: 'e1', imagePath: readingCorner },
  { id: 'e2', imagePath: mathClassroom },
  { id: 'e3', imagePath: studyRoom },
  { id: 'e4', imagePath: library },
  { id: 'e5', imagePath: lectureHall },
  { id: 'e6', imagePath: scienceLab },
];

function hydratePhotoPaths(list: BackgroundOption[]): BackgroundOption[] {
  return list.map((option) => {
    if (option.kind !== 'image') {
      return option;
    }
    const imagePath = cachedBackgroundImage(option.id);
    return imagePath ? { ...option, imagePath } : option;
  });
}

function showError(error: unknown, fallbackKey: string) {
  const code = (error as { code?: number } | undefined)?.code;
  const messageKey = code === ERR_VIRTUAL_BACKGROUND_PACKAGE_REQUIRED
    ? 'VirtualBackground.PackageRequired'
    : fallbackKey;
  TUIToast.error(t(messageKey));
}

function handleAbort(code: number) {
  if (code === -1006) {
    TUIToast.error(t('VirtualBackground.Aborted'));
  }
}

function isVirtualBackgroundSupported(): boolean {
  try {
    const plugin = TRTCCloud.getPlugin('VirtualBackground');
    return !!plugin && 'isSupported' in plugin && plugin.isSupported();
  } catch {
    return false;
  }
}

export function VirtualBackgroundSettings(props: VirtualBackgroundSettingsProps) {
  const { previewReady = true, compact = false, className, style } = props;
  const { t: translate } = useI18n();
  const { isCameraTesting } = useDeviceStore();
  const cloudRef = useRef<TRTCCloud & RTCEvents>(TRTCCloud.getTRTCShareInstance({}) as TRTCCloud & RTCEvents);

  const [options, setOptionsState] = useState<BackgroundOption[]>(
    () => hydratePhotoPaths(createDefaultBackgroundOptions(BACKGROUND_PHOTOS)),
  );
  const [selectedId, setSelectedIdState] = useState('none');
  const [isReady, setIsReadyState] = useState(false);
  // Async flows read these between renders, like Vue refs.
  const optionsRef = useRef(options);
  const selectedIdRef = useRef(selectedId);
  const isReadyRef = useRef(isReady);
  const previewReadyRef = useRef(previewReady);
  previewReadyRef.current = previewReady;
  const isCameraTestingRef = useRef(isCameraTesting);
  isCameraTestingRef.current = isCameraTesting;

  function setOptions(next: BackgroundOption[]) {
    optionsRef.current = next;
    setOptionsState(next);
  }

  function setSelectedId(next: string) {
    selectedIdRef.current = next;
    setSelectedIdState(next);
  }

  function setIsReady(next: boolean) {
    isReadyRef.current = next;
    setIsReadyState(next);
  }

  function labelFor(option: BackgroundOption): string {
    if (option.kind === 'none') {
      return translate('VirtualBackground.Close');
    }
    if (option.kind === 'blur') {
      return translate('VirtualBackground.Blurred');
    }
    return translate('VirtualBackground.Custom');
  }

  function restoreSelection() {
    const config = virtualBackgroundConfig;
    const recalled = config?.type === 'image' ? recalledBackgroundId(config.imagePath) : undefined;
    setSelectedId(recalled ?? resolveSelectedBackgroundId(config, optionsRef.current));
  }

  async function apply(option: BackgroundOption) {
    const imagePath = await resolveBackgroundImagePath(option);
    const next = option.kind === 'image' ? { ...option, imagePath } : option;
    if (option.kind === 'image') {
      setOptions(optionsRef.current.map(item => (item.id === option.id ? next : item)));
    }
    const config = toVirtualBackgroundParams(next);
    await applyVirtualBackground(cloudRef.current, config, isCameraTestingRef.current);
    virtualBackgroundConfig = config;
  }

  async function applyCurrent() {
    // A saved image missing from this panel's list (e.g. another scene's set) is
    // left as-is instead of falling back to 'none' and overwriting it.
    const current = optionsRef.current.find(item => item.id === selectedIdRef.current);
    if (!current || !previewReadyRef.current) {
      return;
    }
    await apply(current);
  }

  async function select(id: string) {
    if (!isReadyRef.current) {
      return;
    }
    const option = optionsRef.current.find(item => item.id === id);
    if (!option) {
      return;
    }
    setSelectedId(id);
    try {
      await apply(option);
    } catch (error) {
      restoreSelection();
      showError(error, 'VirtualBackground.ApplyFailed');
    }
  }

  const fnsRef = useRef({ restoreSelection, applyCurrent });
  fnsRef.current = { restoreSelection, applyCurrent };

  useEffect(() => {
    let disposed = false;
    const cloud = cloudRef.current;
    if (!isVirtualBackgroundSupported()) {
      TUIToast.error(t('VirtualBackground.NotSupported'));
      return undefined;
    }
    cloud.on('onError', handleAbort);
    (async () => {
      try {
        await cloud.useVirtualBackground(VIRTUAL_BACKGROUND_ASSETS_PATH);
        if (disposed) {
          return;
        }
        fnsRef.current.restoreSelection();
        setIsReady(true);
        await fnsRef.current.applyCurrent();
      } catch (error) {
        showError(error, 'VirtualBackground.InitializeFailed');
      }
    })();
    return () => {
      disposed = true;
      cloud.off('onError', handleAbort);
    };
  }, []);

  const isFirstPreviewReadyRef = useRef(true);
  useEffect(() => {
    if (isFirstPreviewReadyRef.current) {
      isFirstPreviewReadyRef.current = false;
      return;
    }
    if (previewReady && isReadyRef.current) {
      fnsRef.current.applyCurrent().catch((error: unknown) => {
        showError(error, 'VirtualBackground.ApplyFailed');
      });
    }
  }, [previewReady]);

  return (
    <div
      className={['virtual-background-settings', compact ? 'is-compact' : '', className ?? ''].filter(Boolean).join(' ')}
      style={style}
      role="tabpanel"
    >
      <div className="virtual-background-grid">
        {options.map(option => (
          <button
            key={option.id}
            className={[
              'virtual-background-item',
              option.id === selectedId ? 'is-active' : '',
              option.kind !== 'image' ? 'is-soft' : '',
              option.kind === 'blur' ? 'is-blur' : '',
            ].filter(Boolean).join(' ')}
            type="button"
            disabled={!isReady}
            title={labelFor(option)}
            aria-pressed={option.id === selectedId}
            onClick={() => {
              void select(option.id);
            }}
          >
            <span
              className="virtual-background-face"
              style={option.thumbnail ? { backgroundImage: option.thumbnail } : undefined}
            >
              {option.kind === 'none' && <IconClose size={22} />}
              {option.kind === 'blur' && <IconVirtualBg size={22} />}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default VirtualBackgroundSettings;
