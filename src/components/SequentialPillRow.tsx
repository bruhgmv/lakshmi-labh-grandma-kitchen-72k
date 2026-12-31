import React from 'react';
import {spring} from 'remotion';
import {C, EASE_OUT, F, FPS, ramp, unramp} from '../theme';
import {visible} from './hudKit';

export type PillItem = {text: string; atFrame?: number};

export type SequentialPillRowProps = {
  frame: number;
  /** Item pop times are startFrame + atFrame (or startFrame + i * staggerFrames). */
  startFrame: number;
  endFrame: number;
  items: Array<PillItem | string>;
  staggerFrames?: number;
  size?: 'md' | 'lg';
  tone?: 'gold' | 'emerald';
  align?: 'center' | 'left';
  left?: number;
  bottom?: number;
  top?: number;
  gap?: number;
};

/**
 * Row of frosted pop-in pills. Each pill springs in (0.5 s stagger by default);
 * pop times can also be pinned per pill with atFrame. Hidden pills keep their
 * slot so the row never re-flows while it is being revealed.
 */
export const SequentialPillRow: React.FC<SequentialPillRowProps> = ({
  frame,
  startFrame,
  endFrame,
  items,
  staggerFrames = 30,
  size = 'md',
  tone = 'gold',
  align = 'center',
  left = 72,
  bottom = 140,
  top,
  gap = 18,
}) => {
  if (!visible(frame, startFrame, endFrame)) return null;
  const outP = unramp(frame, endFrame - 12, 12);
  const accent = tone === 'emerald' ? C.emerald : C.gold;
  const borderColor = tone === 'emerald' ? 'rgba(16, 185, 129, 0.55)' : 'rgba(245, 184, 46, 0.48)';
  const fontSize = size === 'lg' ? 35 : 30;
  const padY = size === 'lg' ? 17 : 14;
  const padX = size === 'lg' ? 34 : 29;

  return (
    <div
      style={{
        position: 'absolute',
        left: align === 'center' ? '50%' : left,
        top,
        bottom: top === undefined ? bottom : undefined,
        opacity: outP,
        transform: align === 'center' ? `translateX(-50%) translateY(${(1 - outP) * -12}px)` : `translateY(${(1 - outP) * -12}px)`,
        display: 'flex',
        alignItems: 'center',
        gap,
        whiteSpace: 'nowrap',
        zIndex: 22,
      }}
    >
      {items.map((raw, i) => {
        const item: PillItem = typeof raw === 'string' ? {text: raw} : raw;
        const at = startFrame + (item.atFrame ?? i * staggerFrames);
        const shown = frame >= at;
        const sp = shown
          ? spring({frame: frame - at, fps: FPS, config: {damping: 13, stiffness: 210, mass: 0.6}})
          : 0;
        const op = shown ? ramp(frame, at, 8, EASE_OUT) : 0;
        return (
          <div
            key={item.text}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 13,
              padding: `${padY}px ${padX}px`,
              borderRadius: 999,
              backgroundColor: C.panel,
              backgroundImage:
                'linear-gradient(180deg, rgba(255, 255, 255, 0.085) 0%, rgba(255, 255, 255, 0.015) 42%, rgba(255, 255, 255, 0) 66%)',
              border: `1px solid ${borderColor}`,
              boxShadow: '0 18px 46px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
              opacity: op,
              transform: `translateY(${(1 - sp) * 20}px) scale(${(0.82 + 0.18 * sp).toFixed(4)})`,
              transformOrigin: '50% 100%',
            }}
          >
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: '50%',
                backgroundColor: accent,
                boxShadow: `0 0 14px ${accent}`,
                flex: '0 0 11px',
              }}
            />
            <span
              style={{
                fontFamily: F.sans,
                fontSize,
                fontWeight: 700,
                letterSpacing: '-0.012em',
                color: '#FFFFFF',
                lineHeight: 1.1,
              }}
            >
              {item.text}
            </span>
          </div>
        );
      })}
    </div>
  );
};
