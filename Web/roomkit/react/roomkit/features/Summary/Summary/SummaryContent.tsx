import { useI18n } from '../../../i18n';
import { parseSummaryMarkdown } from '../parseSummaryMarkdown';
import type { SummarySegment } from '../parseSummaryMarkdown';
import { useSummaryState } from '../useSummaryState';
import './SummaryContent.scss';

export interface SummaryContentProps {
  inMeeting?: boolean;
  mobile?: boolean;
  content?: string;
  className?: string;
}

function renderSegments(segments: SummarySegment[]) {
  return segments.map((segment, segmentIndex) => (
    segment.bold
      ? <strong key={segmentIndex}>{segment.text}</strong>
      : <span key={segmentIndex}>{segment.text}</span>
  ));
}

export function SummaryContent(props: SummaryContentProps) {
  const { inMeeting, mobile, content, className } = props;
  const { t } = useI18n();
  const { summary } = useSummaryState();
  const summaryBlocks = parseSummaryMarkdown(content ?? summary.content);

  return (
    <div
      className={[
        'summary-md',
        mobile ? 'is-mobile' : '',
        inMeeting ? 'summary-md-live' : '',
        className ?? '',
      ].filter(Boolean).join(' ')}
    >
      <div className="summary-md-body">
        {!inMeeting && !summaryBlocks.length ? (
          <p className="summary-content-empty">
            {t('Summary.Empty')}
          </p>
        ) : summaryBlocks.map((block, index) => {
          if (block.header && !block.documentTitle && block.headerLevel === 4) {
            return <h4 key={index}>{renderSegments(block.header)}</h4>;
          }
          if (block.header && !block.documentTitle && block.headerLevel === 5) {
            return <h5 key={index}>{renderSegments(block.header)}</h5>;
          }
          if (block.header && !block.documentTitle && block.headerLevel === 6) {
            return <h6 key={index}>{renderSegments(block.header)}</h6>;
          }
          if (block.items) {
            return (
              <ul key={index}>
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>{renderSegments(item)}</li>
                ))}
              </ul>
            );
          }
          if (block.orderedItems) {
            return (
              <ol key={index}>
                {block.orderedItems.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <span>{renderSegments(item)}</span>
                  </li>
                ))}
              </ol>
            );
          }
          if (block.paragraph) {
            return <p key={index}>{renderSegments(block.paragraph)}</p>;
          }
          return null;
        })}
      </div>
    </div>
  );
}

export default SummaryContent;
