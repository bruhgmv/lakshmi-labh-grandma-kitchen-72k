import React from 'react';
import {C, F} from '../theme';
import {panelStyle, splitBullet, upperLabel, visible, presence} from './hudKit';

export type SideInfoCardProps = {
  frame: number;
  startFrame: number;
  endFrame: number;
  /** Full text as written in the script; " • " splits into bold title + muted subtext. */
  text?: string;
  title?: string;
  subtext?: string;
  side?: 'left' | 'right';
  bottom?: number;
  top?: number;
  maxWidth?: number;
  accent?: string;
};

/**
 * Dark frosted side card with a 3 px Warm Gold bar on the left,
 * bold white title and muted uppercase subtext. Defaults lower-left.
 */
export const SideInfoCard: React.FC<SideInfoCardProps> = ({
  frame,
  startFrame,
  endFrame,
  text,
  title,
  subtext,
  side = 'left',
  bottom = 118,
  top,
  maxWidth = 1120,
  accent = C.gold,
}) => {
  const [derivedTitle, derivedSub] = text ? splitBullet(text) : [title ?? '', subtext];
  const head = title ?? derivedTitle;
  const sub = subtext ?? derivedSub;
  if (!visible(frame, startFrame, endFrame)) return null;
  const s = presence(frame, startFrame, endFrame, {rise: 20, slideX: side === 'left' ? -38 : 38});
  return (
    <div
      style={{
        position: 'absolute',
        left: side === 'left' ? 72 : undefined,
        right: side === 'right' ? 72 : undefined,
        top,
        bottom: top === undefined ? bottom : undefined,
        maxWidth,
        opacity: s.opacity,
        transform: `translate3d(${s.x}px, ${s.y}px, 0) scale(${s.scale})`,
        transformOrigin: side === 'left' ? '0% 100%' : '100% 100%',
        zIndex: 20,
      }}
    >
      <div
        style={panelStyle(C.panel, C.panelBorder, {
          borderRadius: 20,
          padding: '24px 40px 24px 42px',
          position: 'relative',
          overflow: 'hidden',
        })}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: 3,
            backgroundColor: accent,
            boxShadow: `0 0 18px ${accent}`,
          }}
        />
        <div
          style={{
            fontFamily: F.sans,
            fontSize: 48,
            fontWeight: 800,
            letterSpacing: '-0.022em',
            lineHeight: 1.12,
            color: '#FFFFFF',
            textShadow: '0 2px 18px rgba(0, 0, 0, 0.35)',
          }}
        >
          {head}
        </div>
        {sub ? (
          <div style={{...upperLabel('rgba(255, 255, 255, 0.64)', 24), marginTop: 10}}>{sub}</div>
        ) : null}
      </div>
    </div>
  );
};
