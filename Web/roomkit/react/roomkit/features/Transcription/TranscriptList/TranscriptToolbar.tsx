import { useState } from 'react';
import type { ReactNode } from 'react';
import { IconCopy, IconSearch, IconSettings, TUIInput, TUIPopover, TUITooltip } from '../../../base';
import { useI18n } from '../../../i18n';
import { useASRState, useRoomAITranscriberState } from '../useASRState';
import './TranscriptToolbar.scss';

export interface TranscriptToolbarProps {
  mobile?: boolean;
  settingsPressed?: boolean;
  keyword: string;
  onKeywordChange: (value: string) => void;
  onClearSearch: () => void;
  onCopy: () => void;
  onSettings: () => void;
  onCloseSettings: () => void;
  settingsSlot?: ReactNode;
}

export function TranscriptToolbar(props: TranscriptToolbarProps) {
  const {
    mobile = false,
    settingsPressed = false,
    keyword,
    onKeywordChange,
    onClearSearch,
    onCopy,
    onSettings,
    onCloseSettings,
    settingsSlot,
  } = props;
  const { t } = useI18n();
  const { asrOn, asrStarted } = useASRState();
  const { realtimeMessageList } = useRoomAITranscriberState();
  const [searchOpen, setSearchOpen] = useState(false);

  const hasMessages = realtimeMessageList.some(message => Boolean(message.sourceText));
  const statusLabel = asrOn
    ? t('AITools.Transcribing')
    : t(asrStarted ? 'AITools.TranscriptionStopped' : 'AITools.TranscriptionNotStarted');

  function closeSearch() {
    setSearchOpen(false);
    onClearSearch();
  }

  function toggleSearch() {
    if (searchOpen) {
      closeSearch();
    } else {
      setSearchOpen(true);
    }
  }

  function handleSearchBlur() {
    if (!keyword.trim()) {
      setSearchOpen(false);
    }
  }

  function onSettingsOpenChange(open: boolean) {
    if (open) {
      onSettings();
    } else {
      onCloseSettings();
    }
  }

  return (
    <div className={['transcript-toolbar', mobile ? 'transcript-toolbar-mobile' : ''].filter(Boolean).join(' ')}>
      <div className="transcript-toolbar-bar">
        <div className={['transcript-toolbar-status', asrOn ? 'is-running' : ''].filter(Boolean).join(' ')}>
          <span className="transcript-toolbar-status-dot" />
          <span className="transcript-toolbar-status-label">{statusLabel}</span>
        </div>

        <div className="transcript-toolbar-actions">
          <TUITooltip content={t('AITools.Search')} placement="bottom" disabled={mobile}>
            <div
              className={['transcript-toolbar-action', searchOpen ? 'is-on' : ''].filter(Boolean).join(' ')}
              role="button"
              tabIndex={0}
              onMouseDown={event => event.preventDefault()}
              onClick={toggleSearch}
            >
              <IconSearch size={16} />
            </div>
          </TUITooltip>

          <TUITooltip
            content={t(keyword.trim() ? 'AITools.CopySearchResult' : 'AITools.CopyTranscript')}
            placement="bottom"
            disabled={mobile || !hasMessages}
          >
            <div
              className="transcript-toolbar-action"
              role="button"
              tabIndex={0}
              aria-disabled={!hasMessages}
              onClick={() => {
                if (hasMessages) {
                  onCopy();
                }
              }}
            >
              <IconCopy size={16} />
            </div>
          </TUITooltip>

          {settingsSlot != null
            ? (
              <TUIPopover
                open={settingsPressed}
                placement="bottom-end"
                padded={false}
                onUpdateOpen={onSettingsOpenChange}
                contentSlot={settingsSlot}
              >
                <TUITooltip
                  content={t('AITools.Settings')}
                  placement="bottom"
                  disabled={mobile || settingsPressed}
                >
                  <div
                    className={['transcript-toolbar-action', settingsPressed ? 'is-on' : ''].filter(Boolean).join(' ')}
                    role="button"
                    tabIndex={0}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSettings();
                    }}
                  >
                    <IconSettings size={16} />
                  </div>
                </TUITooltip>
              </TUIPopover>
            )
            : (
              <div
                className="transcript-toolbar-action"
                role="button"
                tabIndex={0}
                onClick={onSettings}
              >
                <IconSettings size={16} />
              </div>
            )}
        </div>
      </div>

      {searchOpen ? (
        <div className="transcript-toolbar-search-row">
          <TUIInput
            className="transcript-toolbar-search"
            modelValue={keyword}
            size="sm"
            autoFocus
            clearable
            placeholder={t('AITools.SearchPlaceholder')}
            prefixSlot={<IconSearch size={14} />}
            onUpdateModelValue={value => onKeywordChange(String(value ?? ''))}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                closeSearch();
              }
            }}
            onBlur={handleSearchBlur}
          />
        </div>
      ) : null}
    </div>
  );
}

export default TranscriptToolbar;
