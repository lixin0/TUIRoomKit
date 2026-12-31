import { svgFromHtml } from '../createIcon';

/** Document cards with two sparkles used by the empty live meeting minutes panel. */
export const IconMinutesEmpty = svgFromHtml(
  'IconMinutesEmpty',
  '0 0 120 96',
  '<ellipse fill="var(--rk-text-primary)" fill-opacity="0.05" cx="60" cy="88" rx="38" ry="5"/>'
  + '<rect fill="var(--rk-bg-raised)" stroke="var(--rk-border)" x="22" y="22" width="58" height="54" rx="10" transform="rotate(-10 51 49)"/>'
  + '<rect fill="color-mix(in srgb, var(--rk-text-primary) 4%, var(--rk-bg-surface))" stroke="var(--rk-border)" x="34" y="14" width="56" height="66" rx="10"/>'
  + '<rect fill="var(--rk-text-primary)" fill-opacity="0.12" x="44" y="27" width="23" height="6" rx="3"/>'
  + '<rect fill="var(--rk-text-primary)" fill-opacity="0.08" x="44" y="42" width="36" height="4" rx="2"/>'
  + '<rect fill="var(--rk-text-primary)" fill-opacity="0.08" x="44" y="52" width="36" height="4" rx="2"/>'
  + '<rect fill="var(--rk-text-primary)" fill-opacity="0.08" x="44" y="62" width="22" height="4" rx="2"/>'
  + '<path fill="var(--rk-brand)" d="M86 9q2 12 14 14-12 2-14 14-2-12-14-14 12-2 14-14Z"/>'
  + '<path fill="var(--rk-brand)" opacity=".55" d="M100 3q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7Z"/>',
);
