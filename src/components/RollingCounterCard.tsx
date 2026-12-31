import React from 'react';
import {spring} from 'remotion';
import {C, EASE_OUT, F, FPS, fmtIN, ramp, unramp} from '../theme';
import {numStyle, upperLabel, visible} from './hudKit';

export type CounterTone = 'gold' | 'emerald' | 'crimson';
export type CounterVariant = 'dark' | 'gold' | 'emerald';

export type RollingCounterCardProps = {
  frame: number;
  startFrame: number;
  endFrame: number;
  label: string;
  /** Value the counter starts from (default 0). */
  from?: number;
  /** Value the counter lands on. */
  to: number;
  prefix?: string;
  suffix?: string;
  pill: string;
  pillColor?: CounterTone;
  variant?: CounterVariant;
  top?: number;
  bottom?: number;
  rollFrames?: number;
  minWidth?: number;
};

const TONE: Record<
  CounterTone,
  {accent: string; pillBg: string; pillColor: string; glow: string; pillBorder: string}
> = {
  gold: {
    accent: C.gold,
    pillBg: C.gold,
    pillColor: '#241A04',
    glow: 'rgba(245, 184, 46, 0.5)',
    pillBorder: 'rgba(255, 224, 138, 0.65)',
  },
  emerald: {
    accent: C.emerald,
    pillBg: C.emerald,
    pillColor: '#052E22',
    glow: 'rgba(16, 185, 129, 0.5)',
    pillBorder: 'rgba(110, 231, 183, 0.6)',
  },
  crimson: {
    accent: C.crimson,
    pillBg: C.crimson,
    pillColor: '#FFFFFF',
    glow: 'rgba(239, 68, 68, 0.5)',
    pillBorder: 'rgba(252, 165, 165, 0.6)',
  },
};

const VARIANT: Record<CounterVariant, {bg: string; border: string; shadow: string; sheen: string}> = {
  dark: {
    bg: C.panel,
    border: C.panelBorder,
    shadow: '0 26px 70px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
    sheen: 'linear-gradient(180deg, rgba(255, 255, 255, 0.075) 0%, rgba(255, 255, 255, 0.015) 38%, rgba(255, 255, 255, 0) 62%)',
  },
  gold: {
    bg: C.goldPanel,
    border: C.gold,
    shadow:
      '0 0 46px rgba(245, 184, 46, 0.24), 0 26px 70px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 235, 180, 0.18)',
    sheen: 'linear-gradient(180deg, rgba(245, 184, 46, 0.2) 0%, rgba(245, 184, 46, 0.03) 44%, rgba(245, 184, 46, 0) 68%)',
  },
  emerald: {
    bg: C.emeraldPanel,
    border: C.emerald,
    shadow:
      '0 0 46px rgba(16, 185, 129, 0.26), 0 26px 70px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(190, 255, 225, 0.16)',
    sheen: 'linear-gradient(180deg, rgba(16, 185, 129, 0.2) 0%, rgba(16, 185, 129, 0.03) 44%, rgba(16, 185, 129, 0) 68%)',
  },
};

/**
 * Dark frosted rounded counter card: small uppercase label, huge tabular-nums
 * figure rolling `from` -> `to` with ease-out, then a colored status pill that
 * pops in the moment the roll lands.
 */
export const RollingCounterCard: React.FC<RollingCounterCardProps> = ({
  frame,
  startFrame,
  endFrame,
  label,
  from = 0,
  to,
  prefix = '₹',
  suffix = '',
  pill,
  pillColor = 'emerald',
  variant = 'dark',
  top,
  bottom = 118,
  rollFrames,
  minWidth = 780,
}) => {
  if (!visible(frame, startFrame, endFrame)) return null;
  const t = TONE[pillColor];
  const v = VARIANT[variant];

  const inP = ramp(frame, startFrame, 12, EASE_OUT);
  const outP = unramp(frame, endFrame - 12, 12);
  const opacity = Math.min(inP, outP);
  const enterSp = spring({frame: frame - startFrame, fps: FPS, config: {damping: 15, stiffness: 170, mass: 0.7}});
  const scale = 0.94 + 0.06 * enterSp;
  const y = (1 - inP) * 28 - (1 - outP) * 12;

  const visibleFrames = endFrame - startFrame;
  const roll = rollFrames ?? Math.min(150, Math.max(48, Math.floor(visibleFrames * 0.45)));
  const rollStart = startFrame + 8;
  const rollP = Math.min(1, Math.max(0, (frame - rollStart) / roll));
  const eased = EASE_OUT(rollP);
  const value = Math.round(from + (to - from) * eased);
  const landFrame = rollStart + roll;
  const landed = frame >= landFrame;
  const landSp = landed
    ? spring({frame: frame - landFrame, fps: FPS, config: {damping: 11, stiffness: 190, mass: 0.6}})
    : 0;
  const pillOpacity = landed ? ramp(frame, landFrame, 8, EASE_OUT) : 0;
  const pillScale = landed ? 0.72 + 0.28 * landSp : 0.72;
  const flash = landed ? Math.max(0, 1 - (frame - landFrame) / 26) : 0;

  const unitLike = suffix.trim().startsWith('/');
  const suffixSize = suffix === '' ? 0 : unitLike ? 46 : 92;
  const suffixColor = unitLike ? 'rgba(255, 255, 255, 0.86)' : t.accent;
  const prefixColor = variant === 'gold' ? C.goldSoft : variant === 'emerald' ? C.emeraldSoft : t.accent;

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top,
        bottom: top === undefined ? bottom : undefined,
        opacity,
        transform: `translateX(-50%) translateY(${y.toFixed(2)}px) scale(${scale.toFixed(4)})`,
        transformOrigin: top === undefined ? '50% 100%' : '50% 0%',
        zIndex: 25,
      }}
    >
      <div
        style={{
          position: 'relative',
          minWidth,
          padding: '22px 56px 28px',
          borderRadius: 28,
          textAlign: 'center',
          overflow: 'hidden',
          backgroundColor: v.bg,
          backgroundImage: v.sheen,
          border: `1.5px solid ${v.border}`,
          boxShadow: v.shadow,
        }}
      >
        <div
          style={{
            width: 64,
            height: 4,
            borderRadius: 2,
            margin: '0 auto 12px',
            backgroundColor: t.accent,
            boxShadow: `0 0 ${16 + 14 * flash}px ${t.glow}`,
            opacity: 0.95,
          }}
        />
        <div style={{...upperLabel(t.accent, 24), letterSpacing: '0.115em', whiteSpace: 'nowrap'}}>{label}</div>

        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'center',
            whiteSpace: 'nowrap',
            lineHeight: 1,
            marginTop: 4,
          }}
        >
          {prefix ? (
            <span
              style={{
                fontFamily: F.display,
                fontSize: 86,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: prefixColor,
                marginRight: 6,
                ...numStyle,
              }}
            >
              {prefix}
            </span>
          ) : null}
          <span
            style={{
              fontFamily: F.display,
              fontSize: 130,
              fontWeight: 900,
              letterSpacing: '-0.035em',
              color: '#FFFFFF',
              textShadow: `0 6px 30px rgba(0, 0, 0, 0.5), 0 0 ${34 * flash}px ${t.glow}`,
              ...numStyle,
            }}
          >
            {fmtIN(value)}
          </span>
          {suffix ? (
            <span
              style={{
                fontFamily: F.display,
                fontSize: suffixSize,
                fontWeight: unitLike ? 800 : 900,
                letterSpacing: unitLike ? '0.01em' : '-0.02em',
                color: suffixColor,
                marginLeft: unitLike ? 14 : 6,
                ...numStyle,
              }}
            >
              {suffix}
            </span>
          ) : null}
        </div>

        <div style={{marginTop: 16, height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 28px',
              height: 54,
              borderRadius: 999,
              backgroundColor: t.pillBg,
              border: `1.5px solid ${t.pillBorder}`,
              boxShadow: `0 10px 28px ${t.glow}`,
              color: t.pillColor,
              fontFamily: F.sans,
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: '0.035em',
              whiteSpace: 'nowrap',
              opacity: pillOpacity,
              transform: `scale(${pillScale.toFixed(4)})`,
            }}
          >
            {pill}
          </div>
        </div>
      </div>
    </div>
  );
};
