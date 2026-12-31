import { useEffect } from 'react';
import {
  IconMinutes,
  IconMinutesEmpty,
  IconSave,
  TUICopyButton,
  TUIToast,
  TUITooltip,
  useCopyFeedback,
} from '../../../base';
import { useI18n } from '../../../i18n';
import { formatDurationToClock } from '../../../utils/formatTimestamp';
import SummaryContent from '../../Summary/Summary/SummaryContent';
import { exportSummary, summaryDownloadText } from '../../Summary/exportSummary';
import {
  formatHistoryRoomDate,
  formatHistoryRoomTimeRange,
} from '../useHistoryRoomState';
import type { HistoryRoomRecord } from '../useHistoryRoomState';
import './HistoryRoomSummary.scss';

const SKELETON_SECTIONS = [
  { delay: '0s', titleWidth: '64px', bulleted: false, lines: ['100%', '74%', '55%'] },
  { delay: '0.22s', titleWidth: '88px', bulleted: true, lines: ['100%', '74%', '55%', '68%'] },
  { delay: '0.44s', titleWidth: '72px', bulleted: true, lines: ['100%', '62%', '78%'] },
] as const;

export interface HistoryRoomSummaryProps {
  record: HistoryRoomRecord;
  content: string;
  mobile?: boolean;
  className?: string;
}

export function HistoryRoomSummary(props: HistoryRoomSummaryProps) {
  const { record, content, mobile, className } = props;
  const { t } = useI18n();
  const { copiedKeys, isCopyFailed, copy } = useCopyFeedback(record.id);
  const copied = copiedKeys.has('history-room-summary');

  useEffect(() => {
    if (isCopyFailed) {
      TUIToast.error(t('Summary.CopyFailed'));
    }
  }, [isCopyFailed, t]);

  function buildDownloadText(): string {
    const dateRange = `${formatHistoryRoomDate(record)} ${formatHistoryRoomTimeRange(record)}`;
    const duration = t('Summary.Duration', {
      time: formatDurationToClock(Math.max(1000, record.endTime - record.startTime)),
    });
    const attendees = t('Summary.Attendees', { count: record.totalCount });
    const meta = [dateRange, duration, attendees].filter(Boolean).join(' · ');
    return summaryDownloadText(record.roomName, content, meta);
  }

  async function copySummary() {
    if (!content) {
      return;
    }
    await copy('history-room-summary', buildDownloadText());
    if (copiedKeys.has('history-room-summary') && mobile) {
      TUIToast.success(t('Summary.Copied'));
    }
  }

  function downloadSummary() {
    if (!content) {
      return;
    }
    exportSummary(record.roomName, buildDownloadText());
  }

  return (
    <section
      className={[
        'history-room-notes',
        mobile ? 'is-mobile' : '',
        record.summaryStatus !== 'generating' ? 'has-wash' : '',
        className ?? '',
      ].filter(Boolean).join(' ')}
      aria-label={t('HistoryRoom.Notes')}
    >
      <header
        className={[
          'history-room-notes-bar',
          mobile && record.summaryStatus === 'generating' ? 'is-pending-mobile' : '',
        ].filter(Boolean).join(' ')}
      >
        {mobile && record.summaryStatus === 'generating' ? (
          <>
            <strong className="history-room-notes-pending-title">{t('HistoryRoom.Notes')}</strong>
            <span className="history-room-notes-status" role="status">{t('HistoryRoom.Generating')}</span>
          </>
        ) : (
          <>
            <span className="history-room-notes-doc" aria-hidden="true">
              <IconMinutes size={mobile ? 20 : 22} />
            </span>
            <h3 className="history-room-notes-title">
              {t('HistoryRoom.Notes')}
            </h3>
            {record.summaryStatus === 'ready' ? (
              <span className="history-room-notes-ai">
                <svg className="history-room-notes-ai-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M8 1C9 6 10 7 15 8C10 9 9 10 8 15C7 10 6 9 1 8C6 7 7 6 8 1Z" />
                </svg>
                <span>{t('HistoryRoom.AIGenerated')}</span>
              </span>
            ) : null}
            {record.summaryStatus === 'generating' ? (
              <span className="history-room-notes-status" role="status">
                {t('HistoryRoom.Generating')}
              </span>
            ) : null}
            {record.summaryStatus === 'ready' ? (
              <div className="history-room-notes-actions">
                <TUITooltip
                  content={copied ? t('Summary.Copied') : t('Summary.Copy')}
                  placement="bottom"
                  disabled={mobile}
                >
                  <TUICopyButton
                    className="history-room-notes-action"
                    size="lg"
                    copied={copied}
                    disabled={!content}
                    onClick={() => {
                      void copySummary();
                    }}
                  />
                </TUITooltip>
                <TUITooltip
                  content={t('Summary.Export')}
                  placement="bottom"
                  disabled={mobile}
                >
                  <div
                    className="history-room-notes-action"
                    role="button"
                    aria-label={t('Summary.Export')}
                    aria-disabled={!content}
                    onClick={downloadSummary}
                  >
                    <IconSave size={18} />
                  </div>
                </TUITooltip>
              </div>
            ) : null}
          </>
        )}
      </header>

      {record.summaryStatus === 'ready' ? (
        <div className="history-room-notes-scroll">
          <SummaryContent content={content} mobile={mobile} />
        </div>
      ) : null}

      {record.summaryStatus === 'generating' ? (
        <div className="history-room-notes-loading">
          {SKELETON_SECTIONS.map((section, sectionIndex) => (
            <section
              key={sectionIndex}
              className="summary-skeleton-section"
              style={{ ['--sk-delay' as string]: section.delay }}
            >
              <div className="summary-skeleton-head">
                <i className="summary-skeleton-bar" />
                <span className="summary-skeleton-title" style={{ width: section.titleWidth }} />
              </div>
              <div className="summary-skeleton-card">
                {section.lines.map((lineWidth, lineIndex) => (
                  <div key={lineIndex} className="summary-skeleton-row">
                    {section.bulleted ? <i className="summary-skeleton-dot" /> : null}
                    <span className="summary-skeleton-line" style={{ width: lineWidth }} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {record.summaryStatus !== 'ready' && record.summaryStatus !== 'generating' ? (
        <div className="history-room-notes-empty" role="status">
          <IconMinutesEmpty className="history-room-notes-empty-art" />
          <p className="history-room-notes-empty-title">
            {t('HistoryRoom.NoNotes')}
          </p>
        </div>
      ) : null}
    </section>
  );
}

export default HistoryRoomSummary;
