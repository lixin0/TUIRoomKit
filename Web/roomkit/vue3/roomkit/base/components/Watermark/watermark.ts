export interface WatermarkFont {
  color?: string;
  fontSize?: number;
  fontFamily?: string;
  opacity?: number;
}

const FONT_FAMILY = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const LINE_HEIGHT = 1.5;

let measureCtx: CanvasRenderingContext2D | null | undefined;

function measureText(text: string, fontSize: number, fontFamily: string): number {
  if (typeof document !== 'undefined' && measureCtx === undefined) {
    try {
      measureCtx = document.createElement('canvas').getContext('2d');
    } catch {
      measureCtx = null;
    }
  }
  if (measureCtx) {
    measureCtx.font = `${fontSize}px ${fontFamily}`;
    return measureCtx.measureText(text).width;
  }
  return Array.from(text).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0xff ? fontSize : fontSize * 0.6), 0);
}

function clampLine(text: string, fontSize: number, fontFamily: string, maxWidth: number): string {
  if (!Number.isFinite(maxWidth) || maxWidth <= 0 || measureText(text, fontSize, fontFamily) <= maxWidth) {
    return text;
  }
  const chars = Array.from(text);
  let n = chars.length;
  while (n > 0 && measureText(`${chars.slice(0, n).join('').trimEnd()}…`, fontSize, fontFamily) > maxWidth) {
    n -= 1;
  }
  return n > 0 ? `${chars.slice(0, n).join('').trimEnd()}…` : '';
}

function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
}

export function createWatermarkSvgUrl(options: {
  content?: string | string[];
  rotate?: number;
  gap?: [number, number];
  font?: WatermarkFont;
  maxWidth?: number;
  theme: 'light' | 'dark';
}): string {
  const fontSize = options.font?.fontSize ?? 16;
  const fontFamily = options.font?.fontFamily ?? FONT_FAMILY;
  const maxWidth = options.maxWidth ?? Infinity;
  const lines = (Array.isArray(options.content) ? options.content : [options.content ?? ''])
    .map(line => clampLine(String(line ?? '').trim(), fontSize, fontFamily, maxWidth))
    .filter(Boolean);
  if (!lines.length) {
    return '';
  }

  const opacity = options.font?.opacity ?? 0.1;
  const rotate = options.rotate ?? -50;
  const color = options.font?.color ?? (options.theme === 'dark' ? 'rgb(255,255,255)' : 'rgb(0,0,0)');
  const line = fontSize * LINE_HEIGHT;
  const gapX = options.gap?.[0] ?? line * 10;
  const gapY = options.gap?.[1] ?? line * 7;

  const tw = Math.max(...lines.map(item => measureText(item, fontSize, fontFamily)));
  const rad = (Math.abs(rotate) * Math.PI) / 180;
  const cw = Math.max(1, Math.ceil(tw * Math.cos(rad) + line + gapX));
  const ch = Math.max(1, Math.ceil(tw * Math.sin(rad) + line * lines.length + gapY));
  const cx = cw / 2;
  const cy = ch / 2;

  const marks = lines.length === 1
    ? `<text x='${cx}' y='${cy + fontSize / 3}' transform='rotate(${rotate} ${cx} ${cy})'>${escapeXml(lines[0])}</text>`
    : `<g transform='rotate(${rotate} ${cx} ${cy})'>${lines
      .map((item, i) => `<text x='${cx}' y='${cy + fontSize / 3 + (i - (lines.length - 1) / 2) * line}'>${escapeXml(item)}</text>`)
      .join('')}</g>`;

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${cw}' height='${ch}'>`
    + `<g text-anchor='middle' font-family='${escapeXml(fontFamily)}' font-size='${fontSize}' fill='${escapeXml(color)}' fill-opacity='${opacity}'>`
    + `${marks}</g></svg>`;

  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}
