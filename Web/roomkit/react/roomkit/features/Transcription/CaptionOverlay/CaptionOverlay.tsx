import { useEffect, useRef, useState } from 'react';
import {
  IconClose,
  IconSettings,
  IconSpeechToText,
  TUIDragContainer,
  TUIPopover,
  TUITooltip,
} from '../../../base';
import { useI18n } from '../../../i18n';
import { CAPTION_DOCK_EDGE_PADDING, MIN_CAPTION_DOCK_WIDTH } from '../constants';
import { useASRState } from '../useASRState';
import { useSubtitleViewState } from '../useSubtitleViewState';
import SubtitleSettings from '../TranscriptList/SubtitleSettings';
import { useCaptionDockChrome } from './useCaptionDockChrome';
import Subtitle from './Subtitle';
import './CaptionOverlay.scss';

export interface CaptionOverlayProps {
  transcriptOpen?: boolean;
  onToggleTranscript?: () => void;
}

export function CaptionOverlay(props: CaptionOverlayProps) {
  const { transcriptOpen, onToggleTranscript } = props;
  const { t } = useI18n();
  const {
    fontSize,
    dockPosition,
    setDockPosition,
    dockWidth,
    setDockWidth,
    hideCaptionOverlay,
  } = useSubtitleViewState();
  const { captionDisplayMode } = useASRState();

  const [isHovered, setIsHovered] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  const isOverlayHeld = isSettingsOpen || isHovered || isInteracting;
  const {
    hasVisibleContent,
    showDockActions,
    isAutoHidden,
    resetAutoHiddenState,
  } = useCaptionDockChrome(isOverlayHeld);

  function handleInteractionChange(interaction: { isDragging: boolean; isResizing: boolean }) {
    setIsInteracting(interaction.isDragging || interaction.isResizing);
  }

  function handlePointerEnter() {
    setIsHovered(true);
    resetAutoHiddenState();
  }

  const resetRef = useRef(resetAutoHiddenState);
  resetRef.current = resetAutoHiddenState;
  const settingsSeen = useRef(false);
  useEffect(() => {
    if (!settingsSeen.current) {
      settingsSeen.current = true;
      return;
    }
    if (isSettingsOpen) {
      resetRef.current();
    }
  }, [isSettingsOpen]);

  const actionsSeen = useRef(false);
  useEffect(() => {
    if (!actionsSeen.current) {
      actionsSeen.current = true;
      return;
    }
    if (!showDockActions) {
      setIsSettingsOpen(false);
    }
  }, [showDockActions]);

  return (
    <TUIDragContainer
      className={[
        'conference-caption',
        'cap-dock',
        isAutoHidden || !hasVisibleContent ? 'cap-dock-auto-hidden' : '',
      ].filter(Boolean).join(' ')}
      boundary=".conference-stage"
      avoid=".conference-toolbar"
      padding={CAPTION_DOCK_EDGE_PADDING}
      minWidth={MIN_CAPTION_DOCK_WIDTH}
      position={dockPosition}
      onPositionChange={setDockPosition}
      width={dockWidth}
      onWidthChange={setDockWidth}
      onInteractionChange={handleInteractionChange}
      onPointerDown={resetAutoHiddenState}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={() => setIsHovered(false)}
    >
      <div className="cap-dock-body">
        <div className="cap-dock-handle" aria-hidden="true" />
        {showDockActions
          ? (
            <div
              className={[
                'cap-dock-actions',
                isOverlayHeld ? 'is-visible' : '',
              ].filter(Boolean).join(' ')}
            >
              <TUITooltip
                content={t('AITools.RealtimeMessageList')}
                placement="bottom"
                disabled={Boolean(transcriptOpen)}
              >
                <div
                  className={[
                    'cap-dock-action',
                    transcriptOpen ? 'is-active' : '',
                  ].filter(Boolean).join(' ')}
                  role="button"
                  tabIndex={0}
                  aria-pressed={Boolean(transcriptOpen)}
                  onClick={() => onToggleTranscript?.()}
                >
                  <IconSpeechToText size={14} />
                </div>
              </TUITooltip>
              <TUIPopover
                open={isSettingsOpen}
                placement="top-end"
                padded={false}
                onUpdateOpen={setIsSettingsOpen}
                contentSlot={<SubtitleSettings />}
              >
                <TUITooltip
                  content={t('AITools.GroupSubtitle')}
                  placement="bottom"
                  disabled={isSettingsOpen}
                >
                  <div
                    className={[
                      'cap-dock-action',
                      isSettingsOpen ? 'is-active' : '',
                    ].filter(Boolean).join(' ')}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSettingsOpen}
                  >
                    <IconSettings size={14} />
                  </div>
                </TUITooltip>
              </TUIPopover>
              <TUITooltip
                content={t('AITools.SubtitlesClose')}
                placement="bottom"
              >
                <div
                  className="cap-dock-action"
                  role="button"
                  tabIndex={0}
                  onClick={hideCaptionOverlay}
                >
                  <IconClose size={14} />
                </div>
              </TUITooltip>
            </div>
          )
          : null}
        <Subtitle
          captionMode={captionDisplayMode}
          fontSize={fontSize}
          pinned={isOverlayHeld}
        />
      </div>
    </TUIDragContainer>
  );
}

export default CaptionOverlay;
