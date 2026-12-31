import { useEffect } from 'react';
import { useASRState } from '../useASRState';
import TranscriptLog from './TranscriptLog';
import TranscriptToolbar from './TranscriptToolbar';
import { useTranscriptToolbar } from './useTranscriptToolbar';
import './TranscriptListMobile.scss';

export interface TranscriptListMobileProps {
  className?: string;
  onOpenSettings?: () => void;
}

export function TranscriptListMobile(props: TranscriptListMobileProps) {
  const { className, onOpenSettings } = props;
  const { captionDisplayMode, ensureASRStarted } = useASRState();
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
    <div className={['transcript-mobile', className].filter(Boolean).join(' ')}>
      <TranscriptToolbar
        mobile
        keyword={keyword}
        onKeywordChange={setKeyword}
        onClearSearch={clearSearch}
        onCopy={() => {
          void copyLog();
        }}
        onSettings={() => onOpenSettings?.()}
        onCloseSettings={() => {}}
      />
      <TranscriptLog
        ref={listRef}
        captionMode={captionDisplayMode}
        keyword={keyword}
        mobile
      />
    </div>
  );
}

export default TranscriptListMobile;
