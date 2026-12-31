import { IconAISubtitleCC, IconPause, IconSpeechToText } from '../../../base';
import { useI18n } from '../../../i18n';
import type { OverflowSubmenuItem } from '../../../layouts/OverflowToolbarPC/overflowItem';
import { useASRState } from '../useASRState';
import { useSubtitleViewState } from '../useSubtitleViewState';

export function useCaptionEntryMenu(
  transcriptOpen: boolean,
  onToggleTranscript: () => void,
) {
  const { t } = useI18n();
  const { capViewOpen } = useSubtitleViewState();
  const { asrOn, confirmStopASR, toggleLiveCaptions, ensureASRStarted } = useASRState();

  const isCaptionChecked = capViewOpen;
  const items: OverflowSubmenuItem[] = [];
  if (asrOn) {
    items.push(
      {
        command: 'stop',
        label: t('AITools.StopTranscription'),
        icon: IconPause,
        danger: true,
      },
      { divider: true },
    );
  }
  items.push(
    {
      command: 'caption',
      label: t(isCaptionChecked ? 'AITools.SubtitlesClose' : 'AITools.SubtitlesOpen'),
      icon: IconAISubtitleCC,
    },
    {
      command: 'transcript',
      label: t(transcriptOpen ? 'AITools.RealtimeMessageListClose' : 'AITools.RealtimeMessageListOpen'),
      icon: IconSpeechToText,
    },
  );

  function run(command: string): boolean {
    if (command === 'stop') {
      void confirmStopASR();
      return true;
    }
    if (command === 'caption') {
      toggleLiveCaptions();
      return true;
    }
    if (command === 'transcript') {
      const opening = !transcriptOpen;
      onToggleTranscript();
      if (opening) {
        ensureASRStarted();
      }
      return true;
    }
    return false;
  }

  return {
    asrOn,
    items,
    run,
  };
}
