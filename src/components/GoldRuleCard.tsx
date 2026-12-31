import React from 'react';
import {spring} from 'remotion';
import {C, EASE_OUT, F, FPS, ramp, unramp} from '../theme';
import {visible} from './hudKit';

export type GoldRuleCardProps = {
  frame: number;
  startFrame: number;
  endFrame: number;
  title: string;
  /** Optional muted-gold subline under the headline. */
  subtitle?: string;
  children?: React.ReactNode;
  layout?: 'row' | 'column';
  center?: boolean;
  bottom?: number;
  top?: number;
  maxWidth?: number;
  fontSize?: number;
};

/**
 * Warm-gold statement card: rgba(72, 50, 12, 0.88) fill with #F5B82E border.
 * Column layout adds a small gold rule bar above the headline; row layout sits
 * beside a child (e.g. CircularLoopGauge).
 */
export const GoldRuleCard: React.FC<GoldRuleCardProps> = ({
  frame,
  startFrame,
  endFrame,
  title,
  subtitle,
  children,
  layout = 'column',
  center = false,
  bottom = 140,
  top,
  maxWidth = 1520,
  fontSize = 50,
}) => {
  if (!visible(frame, startFrame, endFrame)) return null;
  const enter = ramp(frame, startFrame, 16, EASE_OUT);
  const exit = unramp(frame, endFrame - 14, 14);
  const opacity = Math.min(enter, exit);
  const sp = spring({frame: frame - startFrame, fps: FPS, config: {damping: 15, stiffness: 160, mass: 0.75}});
  const scale = 0.93 + 0.07 * sp;
  const yIn = (1 - enter) * 26;
  const yOut = (1 - exit) * 14;
  const transform = center
    ? `translate(-50%, -50%) translateY(${(yIn - yOut).toFixed(2)}px) scale(${scale.toFixed(4)})`
    : `translateX(-50%) translateY(${(yIn - yOut).toFixed(2)}px) scale(${scale.toFixed(4)})`;
  const isRow = layout === 'row';
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: center ? (top ?? 540) : top,
        bottom: center || top !== undefined ? undefined : bottom,
        maxWidth,
        opacity,
        transform,
        transformOrigin: center ? '50% 50%' : '50% 100%',
        zIndex: 28,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: isRow ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isRow ? 36 : 20,
          padding: isRow ? '28px 48px 28px 50px' : '42px 64px 46px',
          borderRadius: 28,
          backgroundColor: C.goldPanel,
          backgroundImage:
            'linear-gradient(180deg, rgba(245, 184, 46, 0.2) 0%, rgba(245, 184, 46, 0.04) 46%, rgba(245, 184, 46, 0) 74%)',
          border: `1.5px solid ${C.gold}`,
          boxShadow:
            '0 0 46px rgba(245, 184, 46, 0.24), 0 28px 80px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 235, 180, 0.2)',
          textAlign: isRow ? 'left' : 'center',
        }}
      >
        {!isRow ? (
          <div
            style={{
              width: 96,
              height: 4,
              borderRadius: 2,
              backgroundColor: C.gold,
              boxShadow: '0 0 18px rgba(245, 184, 46, 0.85)',
            }}
          />
        ) : null}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isRow ? 'flex-start' : 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              fontFamily: F.display,
              fontSize,
              fontWeight: 800,
              letterSpacing: '-0.024em',
              lineHeight: 1.16,
              color: '#FFF7E0',
              textShadow: '0 3px 22px rgba(0, 0, 0, 0.45)',
              whiteSpace: 'pre-line',
            }}
          >
            {title}
          </div>
          {subtitle ? (
            <div
              style={{
                fontFamily: F.sans,
                fontSize: Math.round(fontSize * 0.5),
                fontWeight: 800,
                letterSpacing: '0.09em',
                lineHeight: 1.25,
                textTransform: 'uppercase',
                color: C.goldSoft,
                textShadow: '0 2px 14px rgba(0, 0, 0, 0.45)',
                whiteSpace: 'nowrap',
              }}
            >
              {subtitle}
            </div>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
};
