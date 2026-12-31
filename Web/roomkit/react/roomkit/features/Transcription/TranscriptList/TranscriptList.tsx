import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useASRState } from '../useASRState';
import SubtitleSettings from './SubtitleSettings';
import TranscriptLog from './TranscriptLog';
import TranscriptToolbar from './TranscriptToolbar';
import { useTranscriptToolbar } from './useTranscriptToolbar';
import './TranscriptList.scss';

export function TranscriptList(props: { style?: CSSProperties }) {
  const { style } = props;
  const { captionDisplayMode, ensureASRStarted } = useASRState();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const {
    keyword,
    setKeyword,
    listRef,
    clearSearch,
    copyLog,
  } = useTranscriptToolbar();

  useEffect(() => {
    ensureASRStarted();
  }, [ensureASRStarted]);

  return (
    <div className="transcript-panel" style={style}>
      <TranscriptToolbar
        keyword={keyword}
        settingsPressed={isSettingsOpen}
        onKeywordChange={setKeyword}
        onClearSearch={clearSearch}
        onCopy={() => {
          void copyLog();
        }}
        onSettings={() => setIsSettingsOpen(open => !open)}
        onCloseSettings={() => setIsSettingsOpen(false)}
        settingsSlot={<SubtitleSettings />}
      />
      <TranscriptLog
        ref={listRef}
        captionMode={captionDisplayMode}
        keyword={keyword}
      />
    </div>
  );
}

export default TranscriptList;
