export interface SummarySegment {
  text: string;
  bold?: boolean;
}

export interface SummaryBlock {
  header?: SummarySegment[];
  headerLevel?: 4 | 5 | 6;
  documentTitle?: boolean;
  paragraph?: SummarySegment[];
  items?: SummarySegment[][];
  orderedItems?: SummarySegment[][];
}

const HEADING_LINE = /^(#{1,6})\s+(.*)$/;
const BULLET_LINE = /^[-*+]\s+(.*)$/;
const ORDERED_LINE = /^\d+[.)]\s+(.*)$/;
const BOLD_SPAN = /\*\*([^*]+)\*\*/g;

function headingMark(line: string): { level: number; text: string } | null {
  const match = line.trim().match(HEADING_LINE);
  if (!match) {
    return null;
  }
  return { level: match[1].length, text: match[2].trim() };
}

function splitBoldSegments(text: string): SummarySegment[] {
  const segments: SummarySegment[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(BOLD_SPAN)) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index) });
    }
    segments.push({ text: match[1], bold: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }
  return segments.length > 0 ? segments : [{ text }];
}

export function parseSummaryMarkdown(content: string): SummaryBlock[] {
  const lines = content.split('\n');
  const marks = lines.map(headingMark);
  const levels = marks.flatMap(mark => (mark ? [mark.level] : []));
  let top = levels.length > 0 ? Math.min(...levels) : 0;
  let documentTitleLine = -1;
  const firstContent = lines.findIndex(line => line.trim());
  if (
    firstContent >= 0
    && levels.filter(level => level === top).length === 1
    && marks[firstContent]?.level === top
  ) {
    documentTitleLine = firstContent;
    const rest = levels.filter(level => level !== top);
    if (rest.length > 0) {
      top = Math.min(...rest);
    }
  }

  const blocks: SummaryBlock[] = [];
  let current: SummaryBlock | null = null;
  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    const heading = marks[index];
    if (heading) {
      const depth = Math.max(0, heading.level - top);
      const headerLevel = (Math.min(depth, 2) + 4) as 4 | 5 | 6;
      current = {
        header: splitBoldSegments(heading.text),
        headerLevel,
        documentTitle: index === documentTitleLine,
      };
      blocks.push(current);
      return;
    }
    const bullet = line.match(BULLET_LINE);
    if (bullet) {
      const item = bullet[1].trim();
      if (item) {
        if (current?.items) {
          current.items.push(splitBoldSegments(item));
        } else {
          current = { items: [splitBoldSegments(item)] };
          blocks.push(current);
        }
      }
      return;
    }
    const ordered = line.match(ORDERED_LINE);
    if (ordered) {
      const item = ordered[1].trim();
      if (item) {
        if (current?.orderedItems) {
          current.orderedItems.push(splitBoldSegments(item));
        } else {
          current = { orderedItems: [splitBoldSegments(item)] };
          blocks.push(current);
        }
      }
      return;
    }
    if (line) {
      current = null;
      blocks.push({ paragraph: splitBoldSegments(line) });
    }
  });
  return blocks;
}
