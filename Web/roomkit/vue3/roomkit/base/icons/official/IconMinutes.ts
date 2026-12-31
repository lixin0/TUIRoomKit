import { svgFromHtml } from '../createIcon';

export const IconMinutes = svgFromHtml(
  'IconMinutes',
  '0 0 24 24',
  '<path d="M13.5 2.5H5.1c-.88 0-1.6.72-1.6 1.6v15.8c0 .88.72 1.6 1.6 1.6h13.8c.88 0 1.6-.72 1.6-1.6V11"/><path d="M7.5 8h3.5M7.5 12.5h9M7.5 17h6"/><path d="M18.5 2.3c.3 1.984 1.216 2.24 3.2 3.2-1.984.3-2.24 1.216-3.2 3.2-.3-1.984-1.216-2.24-3.2-3.2 1.984-.3 2.24-1.216 3.2-3.2z" fill="var(--minutes-spark, currentColor)" stroke="var(--minutes-spark, currentColor)" stroke-width=".8"/>',
  {
    'stroke': 'currentColor',
    'stroke-width': '1.7',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  },
);
