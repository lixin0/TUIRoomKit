import { useEffect, useRef, useState } from 'react';
import { IconLiveMinutes, IconMinutesEmpty } from '../../../base';
import { useI18n } from '../../../i18n';
import SummaryContent from '../Summary/SummaryContent';
import { parseSummaryMarkdown } from '../parseSummaryMarkdown';
import { useSummaryState } from '../useSummaryState';
import './LiveSummary.scss';

const DISSOLVE_MS = 240;
const REVEAL_MS = 640;

const SKELETON_SECTIONS = [
  { delay: '0s', titleWidth: '64px', bulleted: false, lines: ['100%', '74%', '55%'] },
  { delay: '0.22s', titleWidth: '88px', bulleted: true, lines: ['100%', '74%', '55%', '68%'] },
  { delay: '0.44s', titleWidth: '72px', bulleted: true, lines: ['100%', '62%', '78%'] },
] as const;

export interface LiveSummaryProps {
  mobile?: boolean;
  className?: string;
}

export function LiveSummary(props: LiveSummaryProps) {
  const { mobile, className } = props;
  const { t } = useI18n();
  const { isSummaryOn, isSummaryStarting, summaryUpdatedAt, summary } = useSummaryState();
  const [displayedContent, setDisplayedContent] = useState(summary.content);
  const [refreshPhase, setRefreshPhase] = useState<'idle' | 'dissolving' | 'revealing'>('idle');
  const swapTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const hasContent = parseSummaryMarkdown(displayedContent).length > 0;
  const isGenerating = isSummaryOn || isSummaryStarting;
  const updatedText = summaryUpdatedAt ? t('Summary.LastUpdated', { time: summaryUpdatedAt }) : '';

  useEffect(() => {
    clearTimeout(swapTimerRef.current);
    clearTimeout(settleTimerRef.current);
    if (!summary.content) {
      setRefreshPhase('idle');
      setDisplayedContent('');
      return;
    }
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRefreshPhase('idle');
      setDisplayedContent(summary.content);
      return;
    }
    setRefreshPhase('dissolving');
    swapTimerRef.current = setTimeout(() => {
      setDisplayedContent(summary.content);
      setRefreshPhase('revealing');
      settleTimerRef.current = setTimeout(() => {
        setRefreshPhase('idle');
      }, REVEAL_MS);
    }, DISSOLVE_MS);
  }, [summary.content]);

  useEffect(() => {
    if (!isSummaryOn) {
      clearTimeout(swapTimerRef.current);
      clearTimeout(settleTimerRef.current);
      setRefreshPhase('idle');
      setDisplayedContent(summary.content);
    }
  }, [isSummaryOn, summary.content]);

  useEffect(() => () => {
    clearTimeout(swapTimerRef.current);
    clearTimeout(settleTimerRef.current);
  }, []);

  return (
    <div className={['live-summary', mobile ? 'is-mobile' : '', className].filter(Boolean).join(' ')}>
      <div
        className={[
          'live-summary-body',
          hasContent ? 'has-content' : '',
          isGenerating ? 'is-generating' : '',
          refreshPhase === 'dissolving' ? 'is-refreshing' : '',
          refreshPhase === 'revealing' ? 'is-updated' : '',
        ].filter(Boolean).join(' ')}
      >
        <div className="live-summary-sweep" />
        <div className="live-summary-scroll">
          <div className="live-summary-stage">
            {hasContent ? (
              <SummaryContent content={displayedContent} className="live-summary-content" inMeeting />
            ) : isGenerating ? (
              SKELETON_SECTIONS.map((section, sectionIndex) => (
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
              ))
            ) : (
              <div className="live-summary-empty">
                <IconMinutesEmpty className="live-summary-empty-icon" />
                <p className="live-summary-empty-title">
                  {t('Summary.NoContent')}
                </p>
              </div>
            )}
          </div>
        </div>

        {isGenerating ? (
          <div className="live-summary-status-dock">
            <div className="live-summary-status-capsule">
              <div className="live-summary-status-content">
                <IconLiveMinutes className="live-summary-status-icon" size={14} />
                <span className="live-summary-status-label">{t('Summary.GeneratingLabel')}</span>
                {updatedText ? (
                  <>
                    <span className="live-summary-status-sep">·</span>
                    <span className="live-summary-status-updated">{updatedText}</span>
                  </>
                ) : null}
                <i className="live-summary-status-dot" />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default LiveSummary;
