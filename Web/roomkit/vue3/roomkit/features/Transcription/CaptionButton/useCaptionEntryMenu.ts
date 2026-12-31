import { computed, toValue } from 'vue';
import type { MaybeRefOrGetter } from 'vue';
import { IconAISubtitleCC, IconPause, IconSpeechToText, t } from '../../../base';
import type { OverflowSubmenuItem } from '../../../layouts/OverflowToolbarPC/overflowItem';
import { useASRState } from '../useASRState';
import { useSubtitleViewState } from '../useSubtitleViewState';

export function useCaptionEntryMenu(
  transcriptOpen: MaybeRefOrGetter<boolean>,
  onToggleTranscript: () => void,
) {
  const { capViewOpen } = useSubtitleViewState();
  const { asrOn, confirmStopASR, toggleLiveCaptions, ensureASRStarted } = useASRState();

  const isTranscriptOpen = computed(() => toValue(transcriptOpen));
  const isCaptionChecked = computed(() => capViewOpen.value);

  const items = computed<OverflowSubmenuItem[]>(() => {
    const entries: OverflowSubmenuItem[] = [];
    if (asrOn.value) {
      entries.push(
        {
          command: 'stop',
          label: t('AITools.StopTranscription'),
          icon: IconPause,
          danger: true,
        },
        { divider: true },
      );
    }
    entries.push(
      {
        command: 'caption',
        label: t(isCaptionChecked.value ? 'AITools.SubtitlesClose' : 'AITools.SubtitlesOpen'),
        icon: IconAISubtitleCC,
      },
      {
        command: 'transcript',
        label: t(isTranscriptOpen.value ? 'AITools.RealtimeMessageListClose' : 'AITools.RealtimeMessageListOpen'),
        icon: IconSpeechToText,
      },
    );
    return entries;
  });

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
      const opening = !isTranscriptOpen.value;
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
