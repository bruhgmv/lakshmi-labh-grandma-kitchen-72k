import React from 'react';
import {spring} from 'remotion';
import {C, F, FPS, ramp, unramp} from '../theme';
import {panelStyle, splitBullet, upperLabel, visible} from './hudKit';

export type EmeraldCardProps = {
  frame: number;
  startFrame: number;
  endFrame: number;
  /** Full text as written; " • " splits into title + emerald-tinted subtext. */
  text?: string;
  title?: string;
  subtext?: string;
  left?: number;
  bottom?: number;
  top?: number;
  maxWidth?: number;
  fontSize?: number;
};

/**
 * Emerald approval card: rgba(10, 48, 38, 0.88) fill, #10B981 border + glow.
 */
export const EmeraldCard: React.FC<EmeraldCardProps> = ({
  frame,
  startFrame,
  endFrame,
  text,
  title,
  subtext,
  left = 72,
  bottom = 118,
  top,
  maxWidth = 1120,
  fontSize = 46,
}) => {
  const [derivedTitle, derivedSub] = text ? splitBullet(text) : [title ?? '', subtext];
  const head = title ?? derivedTitle;
  const sub = subtext ?? derivedSub;
  if (!visible(frame, startFrame, endFrame)) return null;
  const inP = ramp(frame, startFrame, 10);
  const outP = unramp(frame, endFrame - 12, 12);
  const sp = spring({frame: frame - startFrame, fps: FPS, config: {damping: 14, stiffness: 190, mass: 0.7}});
  const opacity = Math.min(inP, outP);
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        bottom: top === undefined ? bottom : undefined,
        maxWidth,
        opacity,
        transform: `translate3d(${(1 - sp) * -38}px, ${(1 - outP) * -14}px, 0) scale(${0.93 + 0.07 * sp})`,
        transformOrigin: '0% 100%',
        zIndex: 20,
      }}
    >
      <div
        style={panelStyle(C.emeraldPanel, C.emerald, {
          borderWidth: 1.5,
          borderRadius: 22,
          padding: '24px 40px 25px 42px',
          position: 'relative',
          overflow: 'hidden',
          boxShadow:
            '0 0 40px rgba(16, 185, 129, 0.26), 0 26px 70px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(190, 255, 225, 0.14)',
        })}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, rgba(16, 185, 129, 0.18) 0%, rgba(16, 185, 129, 0) 52%)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'relative',
            fontFamily: F.sans,
            fontSize,
            fontWeight: 800,
            letterSpacing: '-0.022em',
            lineHeight: 1.14,
            color: '#FFFFFF',
            textShadow: '0 2px 18px rgba(0, 0, 0, 0.35)',
          }}
        >
          {head}
        </div>
        {sub ? (
          <div
            style={{
              ...upperLabel(C.emeraldSoft, 25),
              position: 'relative',
              marginTop: 9,
              fontWeight: 800,
            }}
          >
            {sub}
          </div>
        ) : null}
      </div>
    </div>
  );
};
