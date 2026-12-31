import type {CSSProperties} from 'react';
import {C, EASE_OUT, F, ramp, unramp} from '../theme';

/** Subtle top-light sheen that keeps translucent panels reading as glass, not flat boxes. */
export const FROST_SHEEN =
  'linear-gradient(180deg, rgba(255, 255, 255, 0.075) 0%, rgba(255, 255, 255, 0.015) 38%, rgba(255, 255, 255, 0) 62%)';

export const panelStyle = (
  bg: string = C.panel,
  borderColor: string = C.panelBorder,
  extra: CSSProperties = {},
): CSSProperties => ({
  backgroundColor: bg,
  backgroundImage: FROST_SHEEN,
  border: `1px solid ${borderColor}`,
  borderRadius: 24,
  boxShadow: '0 26px 70px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
  ...extra,
});

export const numStyle: CSSProperties = {
  fontVariantNumeric: 'tabular-nums',
  fontFeatureSettings: '"tnum" 1, "cv11" 1',
};

export const upperLabel = (color: string, size = 24): CSSProperties => ({
  fontFamily: F.sans,
  fontSize: size,
  fontWeight: 700,
  letterSpacing: '0.11em',
  textTransform: 'uppercase',
  color,
  lineHeight: 1.2,
});

export const visible = (frame: number, start: number, end: number) => frame >= start && frame < end;

export type Presence = {
  visible: boolean;
  opacity: number;
  x: number;
  y: number;
  scale: number;
  exit: number;
};

/** Shared card entrance/exit: quick eased rise + slide, gentle fade-out at the tail. */
export const presence = (
  frame: number,
  start: number,
  end: number,
  {inDur = 12, outDur = 12, rise = 22, slideX = 0}: {inDur?: number; outDur?: number; rise?: number; slideX?: number} = {},
): Presence => {
  if (!visible(frame, start, end)) {
    return {visible: false, opacity: 0, x: slideX, y: rise, scale: 0.96, exit: 0};
  }
  const enter = ramp(frame, start, inDur, EASE_OUT);
  const exit = unramp(frame, end - outDur, outDur);
  const opacity = Math.min(enter, exit);
  const x = (1 - enter) * slideX - (1 - exit) * slideX * 0.45;
  const y = (1 - enter) * rise - (1 - exit) * (rise * 0.4);
  const scale = 0.965 + 0.035 * enter;
  return {visible: true, opacity, x, y, scale, exit};
};

/** "A • B" -> ["A", "B"] for bold title + muted subtext cards. */
export const splitBullet = (text: string): [string, string | undefined] => {
  const idx = text.indexOf(' • ');
  if (idx < 0) return [text, undefined];
  return [text.slice(0, idx), text.slice(idx + 3)];
};

/** Strip a trailing ✓ / ✕ that the tick badge already draws. */
export const stripTick = (text: string) => text.replace(/\s*[✓✕]\s*$/u, '');

export const tickGlyph: Record<'emerald' | 'crimson', string> = {
  emerald: '✓',
  crimson: '✕',
};

export const tickColor: Record<'emerald' | 'crimson', string> = {
  emerald: C.emerald,
  crimson: C.crimson,
};

export const tickGlow: Record<'emerald' | 'crimson', string> = {
  emerald: 'rgba(16, 185, 129, 0.5)',
  crimson: 'rgba(239, 68, 68, 0.5)',
};

export const tickSoft: Record<'emerald' | 'crimson', string> = {
  emerald: C.emeraldSoft,
  crimson: C.crimsonSoft,
};
