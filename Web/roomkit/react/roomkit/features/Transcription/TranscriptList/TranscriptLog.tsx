import { forwardRef, useImperativeHandle } from 'react';
import { IconSearchEmpty, IconTranscriptEmpty, TUIAvatar, TUIList } from '../../../base';
import { useI18n } from '../../../i18n';
import { formatTimestampToTime } from '../../../utils/formatTimestamp';
import {
  getDisplayAvatar,
  getDisplayName,
  getRecordLines,
  useCaptionParticipants,
} from '../display';
import { useASRState, useRoomAITranscriberState } from '../useASRState';
import TypingDots from './TypingDots';
import type { CaptionDisplayMode } from '../constants';
import './TranscriptLog.scss';

interface MessageRow {
  kind: 'message';
  key: string;
  avatarUrl: string;
  speakerName: string;
  time: string;
  sourceText: string;
  translationText: string;
  isLive: boolean;
}

interface GapRow {
  kind: 'gap';
  key: string;
  label: string;
}

type TranscriptRow = MessageRow | GapRow;

export interface TranscriptLogProps {
  captionMode?: CaptionDisplayMode;
  keyword?: string;
  mobile?: boolean;
}

export interface TranscriptLogHandle {
  getLogSnapshot: () => { text: string; count: number };
}

export const TranscriptLog = forwardRef<TranscriptLogHandle, TranscriptLogProps>(
  (props, ref) => {
    const {
      captionMode = 'bilingual',
      keyword = '',
      mobile = false,
    } = props;
    useCaptionParticipants();
    const { t } = useI18n();
    const { asrOn, transcriptGaps } = useASRState();
    const { realtimeMessageList } = useRoomAITranscriberState();
    const keywordLabel = keyword.trim();

    const visibleItems = ((): TranscriptRow[] => {
      const needle = keywordLabel.toLowerCase();
      const rows: TranscriptRow[] = [];
      const gapsAfterSegment = new Map(
        transcriptGaps.map(gap => [gap.afterSegmentId, gap]),
      );

      realtimeMessageList.forEach((message) => {
        if (
          message.sourceText
          && typeof message.timestamp === 'number'
          && Number.isFinite(message.timestamp)
        ) {
          const speakerUserId = message.speakerUserId || 'unknown';
          const speakerName = getDisplayName(speakerUserId);
          const { source, translation } = getRecordLines(message, captionMode);
          if (!needle || [speakerName, source, translation].join('\n').toLowerCase().includes(needle)) {
            rows.push({
              kind: 'message',
              key: message.segmentId,
              avatarUrl: getDisplayAvatar(speakerUserId),
              speakerName,
              time: formatTimestampToTime(message.timestamp, 'HH:mm:ss'),
              sourceText: source,
              translationText: translation,
              isLive: message.isCompleted === false,
            });
          }
        }

        const gap = gapsAfterSegment.get(message.segmentId);
        if (gap && !needle) {
          rows.push({
            kind: 'gap',
            key: gap.key,
            label: t('AITools.TranscriptionGap', {
              start: gap.startTime,
              end: gap.endTime || t('AITools.Now'),
            }),
          });
        }
      });

      return rows;
    })();

    const isSearchEmpty = Boolean(keywordLabel) && visibleItems.length === 0;
    const isIdleEmpty = !keywordLabel && visibleItems.length === 0;

    useImperativeHandle(ref, () => ({
      getLogSnapshot() {
        let count = 0;
        const text = visibleItems.map((row) => {
          if (row.kind === 'gap') {
            return `—— ${row.label} ——`;
          }
          count += 1;
          const translation = row.translationText ? `\n${row.translationText}` : '';
          return `[${row.time}] ${row.speakerName}：${row.sourceText}${translation}`;
        }).join('\n');
        return { text, count };
      },
    }), [visibleItems]);

    return (
      <div className={['transcript-list', mobile ? 'transcript-list-mobile' : ''].filter(Boolean).join(' ')}>
        {isSearchEmpty ? (
          <div className="transcript-empty">
            <IconSearchEmpty className="transcript-empty-icon" />
            <p className="transcript-empty-title">
              {t('AITools.SearchNoResult', { keyword: keywordLabel })}
            </p>
          </div>
        ) : null}
        {!isSearchEmpty && isIdleEmpty ? (
          <div className="transcript-empty">
            <IconTranscriptEmpty className="transcript-empty-icon" />
            <p className="transcript-empty-title">
              {t(asrOn ? 'AITools.TranscriptEmpty' : 'AITools.TranscriptNoContent')}
            </p>
          </div>
        ) : null}
        {!isSearchEmpty && !isIdleEmpty ? (
          <div className="transcript-scroll">
            <TUIList
              className="transcript-log"
              variant="plain"
              height="100%"
              itemSize="auto"
              itemHeight={72}
              overscan={8}
              scrollbar
              stickToBottom={!keyword}
              atBottomThreshold={32}
              jumpToEnd
              jumpLabel={t('RoomChat.jump_to_latest')}
            >
              {visibleItems.map((item, index) => (
                <div
                  key={item.key}
                  className={[
                    item.kind === 'gap' ? 'transcript-gap' : 'transcript-entry',
                    index === 0 ? 'is-first' : '',
                  ].filter(Boolean).join(' ')}
                >
                  {item.kind === 'gap' ? (
                    <span className="transcript-gap-text">{item.label}</span>
                  ) : (
                    <>
                      <TUIAvatar
                        className="transcript-entry-avatar"
                        src={item.avatarUrl}
                        alt={item.speakerName}
                        size={24}
                      />
                      <div className="transcript-entry-main">
                        <div className="transcript-entry-head">
                          <span className="transcript-entry-name">{item.speakerName}</span>
                          <span className="transcript-entry-time">{item.time}</span>
                        </div>
                        <div className="transcript-entry-bubble">
                          <div className="transcript-entry-text">
                            {item.sourceText}
                            {item.isLive ? <TypingDots className="transcript-typing" /> : null}
                          </div>
                          {item.translationText ? (
                            <div className="transcript-entry-trans">
                              {item.translationText}
                              {item.isLive ? <TypingDots className="transcript-typing" /> : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </TUIList>
          </div>
        ) : null}
      </div>
    );
  },
);

TranscriptLog.displayName = 'TranscriptLog';

export default TranscriptLog;
