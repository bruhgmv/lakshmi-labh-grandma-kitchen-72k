import React from 'react';
import {findChapterAtFrame, timeline} from '../data/timeline';
import {C, EASE_OUT, F, ramp} from '../theme';
import {FROST_SHEEN} from './hudKit';

export type TopChapterNavProps = {frame: number};

/**
 * Centered 11-pill chapter rail at y = 24 px, compact so the whole bar
 * (HOOK ... SHARE) sits well clear of the top-right LL | LAKSHMI LABH badge.
 * Active pill: solid Warm Gold (#F5B82E) with ink (#0B0E14) text.
 */
export const TopChapterNav: React.FC<TopChapterNavProps> = ({frame}) => {
  const chapters = timeline.chapters;
  const {cue: activeCue, index: active} = findChapterAtFrame(frame);
  const activeAge = frame - activeCue.startFrame;
  const kick = frame < 20 ? 0 : Math.max(0, 1 - activeAge / 22);
  const intro = ramp(frame, 0, 14, EASE_OUT);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: 24,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          opacity: intro,
          transform: `translateY(${(1 - intro) * -14}px)`,
          zIndex: 40,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 8px',
            borderRadius: 999,
            backgroundColor: C.panel,
            backgroundImage: FROST_SHEEN,
            border: `1px solid ${C.panelBorder}`,
            boxShadow: '0 18px 48px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
          }}
        >
          {chapters.map((ch, i) => {
            const isActive = i === active;
            return (
              <span
                key={ch.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  height: 28,
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontFamily: F.sans,
                  fontSize: 13,
                  fontWeight: isActive ? 800 : 700,
                  letterSpacing: '0.055em',
                  lineHeight: 1,
                  whiteSpace: 'nowrap',
                  color: isActive ? '#0B0E14' : 'rgba(255, 255, 255, 0.76)',
                  backgroundColor: isActive ? C.gold : 'transparent',
                  boxShadow: isActive
                    ? `0 0 ${14 + 16 * kick}px rgba(245, 184, 46, ${0.32 + 0.3 * kick})`
                    : 'none',
                  transform: isActive ? `scale(${1 + 0.045 * kick})` : 'none',
                }}
              >
                {ch.id}
              </span>
            );
          })}
        </div>
      </div>

      {/* Top-right brand badge: (LL) | LAKSHMI LABH */}
      <div
        style={{
          position: 'absolute',
          top: 24,
          right: 40,
          opacity: intro,
          transform: `translateY(${(1 - intro) * -14}px)`,
          zIndex: 41,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            height: 54,
            padding: '0 20px 0 10px',
            borderRadius: 999,
            backgroundColor: C.panel,
            backgroundImage: FROST_SHEEN,
            border: `1px solid ${C.panelBorder}`,
            boxShadow: '0 18px 48px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
            fontFamily: F.sans,
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              backgroundColor: C.gold,
              color: '#0B0E14',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 15,
              fontWeight: 900,
              letterSpacing: '0.02em',
              lineHeight: 1,
              boxShadow: '0 0 16px rgba(245, 184, 46, 0.45)',
              flex: '0 0 36px',
            }}
          >
            {timeline.brand.badge}
          </span>
          <span style={{width: 1, height: 20, backgroundColor: 'rgba(255, 255, 255, 0.24)'}} />
          <span style={{fontSize: 18, fontWeight: 800, letterSpacing: '0.15em', color: '#FFFFFF'}}>
            {timeline.brand.name}
          </span>
        </div>
      </div>
    </>
  );
};
