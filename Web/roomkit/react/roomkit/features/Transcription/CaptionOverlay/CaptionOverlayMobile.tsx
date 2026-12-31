import { IconCapCloseMobile } from '../../../base';
import { useASRState } from '../useASRState';
import { useSubtitleViewState } from '../useSubtitleViewState';
import Subtitle from './Subtitle';
import { useSubtitleAutoHide } from './useSubtitleAutoHide';
import './CaptionOverlayMobile.scss';

export interface CaptionOverlayMobileProps {
  className?: string;
  onOpenSettings?: () => void;
}

export function CaptionOverlayMobile(props: CaptionOverlayMobileProps) {
  const { className, onOpenSettings } = props;
  const { hideCaptionOverlay, capViewOpen } = useSubtitleViewState();
  const { asrOn, captionDisplayMode } = useASRState();

  useSubtitleAutoHide(Boolean(asrOn && capViewOpen));

  return (
    <div
      className={['caption-overlay-mobile', className].filter(Boolean).join(' ')}
      onClick={() => onOpenSettings?.()}
    >
      <div
        className="caption-overlay-mobile-close"
        role="button"
        tabIndex={0}
        onClick={(event) => {
          event.stopPropagation();
          hideCaptionOverlay();
        }}
      >
        <IconCapCloseMobile size={14} />
      </div>
      <Subtitle
        captionMode={captionDisplayMode}
        pinned={false}
        variant="mobile"
      />
    </div>
  );
}

export default CaptionOverlayMobile;
