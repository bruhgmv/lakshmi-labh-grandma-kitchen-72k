import React from 'react';
import {spring} from 'remotion';
import {C, EASE_OUT, F, FPS, ramp, unramp} from '../theme';
import {panelStyle, presence, stripTick, tickColor, tickGlow, tickGlyph, tickSoft, visible} from './hudKit';

export type ChecklistItem = {text: string; atFrame: number};
export type ChecklistTone = 'emerald' | 'crimson';

export type ChecklistCardProps = {
  frame: number;
  startFrame: number;
  endFrame: number;
  title?: string;
  items: ChecklistItem[];
  tone: ChecklistTone;
  left?: number;
  bottom?: number;
  top?: number;
  minWidth?: number;
  maxWidth?: number;
  fontSize?: number;
};

const RGB: Record<ChecklistTone, string> = {
  emerald: '16, 185, 129',
  crimson: '239, 68, 68',
};

/**
 * Live-ticking checklist: every row is visible from the card entrance, then at
 * its own atFrame the round badge fills (green ✓ or red ✕) with a spring pop,
 * the row lights up and flashes briefly. Items tick left-to-right down the list.
 */
export const ChecklistCard: React.FC<ChecklistCardProps> = ({
  frame,
  startFrame,
  endFrame,
  title,
  items,
  tone,
  left = 72,
  bottom = 96,
  top,
  minWidth = 760,
  maxWidth = 1020,
  fontSize = 33,
}) => {
  if (!visible(frame, startFrame, endFrame)) return null;
  const p = presence(frame, startFrame, endFrame, {rise: 20, slideX: -34});
  const rgb = RGB[tone];
  const color = tickColor[tone];
  const glow = tickGlow[tone];
  const outP = unramp(frame, endFrame - 12, 12);
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        bottom: top === undefined ? bottom : undefined,
        minWidth,
        maxWidth,
        opacity: p.opacity,
        transform: `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) scale(${p.scale.toFixed(4)})`,
        transformOrigin: '0% 100%',
        zIndex: 24,
      }}
    >
      <div
        style={panelStyle(C.panel, C.panelBorder, {
          borderRadius: 24,
          padding: '22px 34px 22px 38px',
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
            backgroundColor: color,
            boxShadow: `0 0 18px ${color}`,
          }}
        />
        {title ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              fontFamily: F.sans,
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: tickSoft[tone],
              marginBottom: 10,
              whiteSpace: 'nowrap',
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                backgroundColor: color,
                boxShadow: `0 0 12px ${color}`,
              }}
            />
            {title}
          </div>
        ) : null}
        <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
          {items.map((item) => {
            const active = frame >= item.atFrame;
            const age = frame - item.atFrame;
            const sp = active
              ? spring({frame: age, fps: FPS, config: {damping: 10, stiffness: 230, mass: 0.55}})
              : 0;
            const glyphIn = active ? ramp(frame, item.atFrame, 4, EASE_OUT) : 0;
            const flash = active ? Math.max(0, 1 - age / 28) : 0;
            const rowEnter = ramp(frame, startFrame + items.indexOf(item) * 4, 10, EASE_OUT);
            const rowOpacity = (active ? 1 : 0.46) * rowEnter * outP;
            return (
              <div
                key={item.text}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  margin: '0 -14px',
                  padding: '10px 14px',
                  borderRadius: 14,
                  backgroundColor: active ? `rgba(${rgb}, ${(0.1 + 0.18 * flash).toFixed(3)})` : 'rgba(255, 255, 255, 0.02)',
                  boxShadow: active && flash > 0 ? `inset 0 0 0 1px rgba(${rgb}, ${(0.4 * flash).toFixed(3)})` : 'none',
                  opacity: rowOpacity,
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    flex: '0 0 44px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: active ? color : 'rgba(255, 255, 255, 0.05)',
                    border: active ? `2px solid ${color}` : '2px solid rgba(255, 255, 255, 0.28)',
                    boxShadow: active ? `0 0 22px ${glow}` : 'none',
                    transform: `scale(${(active ? 0.35 + 0.65 * sp : 1).toFixed(4)})`,
                    fontFamily: F.sans,
                    fontSize: 25,
                    fontWeight: 900,
                    lineHeight: 1,
                    color: tone === 'emerald' ? '#052E22' : '#FFFFFF',
                  }}
                >
                  <span style={{opacity: glyphIn, transform: 'translateY(-1px)'}}>{tickGlyph[tone]}</span>
                </div>
                <span
                  style={{
                    fontFamily: F.sans,
                    fontSize,
                    fontWeight: 800,
                    letterSpacing: '-0.014em',
                    lineHeight: 1.15,
                    color: active ? '#FFFFFF' : 'rgba(255, 255, 255, 0.66)',
                    whiteSpace: 'nowrap',
                    textShadow: active ? '0 2px 14px rgba(0, 0, 0, 0.4)' : 'none',
                  }}
                >
                  {stripTick(item.text)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
