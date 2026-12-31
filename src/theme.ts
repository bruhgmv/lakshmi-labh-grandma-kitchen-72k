import type {CSSProperties} from 'react';
import {Easing, interpolate, spring} from 'remotion';

export const W = 1920;
export const H = 1080;
export const FPS = 60;

/** Documentary palette: ink base, warm gold, emerald, crimson + frosted panel fills. */
export const C = {
  ink: '#0B0E14',
  ink2: '#0F141E',
  panel: 'rgba(14, 18, 26, 0.88)',
  panelBorder: 'rgba(255, 255, 255, 0.12)',
  emeraldPanel: 'rgba(10, 48, 38, 0.88)',
  goldPanel: 'rgba(72, 50, 12, 0.88)',
  crimsonPanel: 'rgba(65, 12, 18, 0.88)',
  white: '#FFFFFF',
  muted: 'rgba(255, 255, 255, 0.66)',
  gold: '#F5B82E',
  emerald: '#10B981',
  crimson: '#EF4444',
  goldSoft: '#FFE08A',
  emeraldSoft: '#6EE7B7',
  crimsonSoft: '#FCA5A5',
} as const;

/** System symbol / emoji fallbacks stay behind Inter + Noto Sans Telugu. */
const GLYPH_FALLBACK =
  "'Noto Sans Telugu', 'Noto Sans Symbols 2', 'Noto Sans Symbols', 'Segoe UI Symbol', 'DejaVu Sans', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";

export const F = {
  sans: `'Inter', ${GLYPH_FALLBACK}`,
  display: `'Inter Display', 'Inter', ${GLYPH_FALLBACK}`,
  telugu: "'Noto Sans Telugu', 'Inter', sans-serif",
} as const;

export const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN = Easing.bezier(0.7, 0, 0.84, 0);
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);
export const EASE_SNAP = Easing.bezier(0.34, 1.56, 0.64, 1);

/** 0→1 over [start, start+dur] */
export const ramp = (f: number, start: number, dur: number, easing = EASE_OUT) =>
  interpolate(f, [start, start + Math.max(1, dur)], [0, 1], {...CLAMP, easing});

/** 1 at start, 0 at start+dur */
export const unramp = (f: number, start: number, dur: number, easing = EASE_IN) =>
  interpolate(f, [start, start + Math.max(1, dur)], [1, 0], {...CLAMP, easing});

/** 0→1→0 across [start, end] with fade frames on each side */
export const pulse = (f: number, start: number, end: number, fadeIn = 8, fadeOut = 10) =>
  Math.min(ramp(f, start, fadeIn), unramp(f, end - fadeOut, fadeOut));

/** Spring pop with sensible defaults for HUD cards. */
export const pop = (f: number, start: number, fps = FPS, damping = 14, stiffness = 190) =>
  spring({frame: f - start, fps, config: {damping, stiffness, mass: 0.7}});

export const mixNum = (f: number, start: number, dur: number, from: number, to: number, easing = EASE_OUT) =>
  interpolate(f, [start, start + Math.max(1, dur)], [from, to], {...CLAMP, easing});

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Count-up integer with easing; use fmtIN for Indian grouping. */
export const countUp = (f: number, start: number, dur: number, to: number, from = 0) =>
  Math.round(mixNum(f, start, dur, from, to, EASE_OUT));

/** Indian digit grouping: 20900000 -> 2,09,00,000 */
export const fmtIN = (n: number) => {
  const s = Math.round(Math.abs(n)).toString();
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
};

export type Align = 'left' | 'center' | 'right';

export const abs = (x: number, y: number, extra: CSSProperties = {}): CSSProperties => ({
  position: 'absolute',
  left: x,
  top: y,
  ...extra,
});

/** Deterministic pseudo-random 0..1 from integer seed. */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Window lookup: global frame -> active item */
export const findAtFrame = <T extends {startFrame: number; endFrame: number}>(items: T[], frame: number): T | undefined =>
  items.find((it) => frame >= it.startFrame && frame < it.endFrame);
