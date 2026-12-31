import React from 'react';
import {spring} from 'remotion';
import {C, F, FPS, ramp, unramp} from '../theme';
import {visible} from './hudKit';

export type TiltedAlertStampProps = {
  frame: number;
  startFrame: number;
  endFrame: number;
  text: string;
  /** Optional second line (muted gold, smaller) under the stamped headline. */
  subtitle?: string;
  /** Center point of the stamp in px. */
  top?: number;
  rotate?: number;
  fontSize?: number;
};

/**
 * -3deg tilted dark crimson stamp with a glowing #EF4444 border and ⚠️ / ✕ glyph.
 * Slams in from 2.15x scale with a short impact shake, holds, then fades.
 */
export const TiltedAlertStamp: React.FC<TiltedAlertStampProps> = ({
  frame,
  startFrame,
  endFrame,
  text,
  subtitle,
  top = 540,
  rotate = -3,
  fontSize = 54,
}) => {
  if (!visible(frame, startFrame, endFrame)) return null;
  const raw = spring({frame: frame - startFrame, fps: FPS, config: {damping: 12, stiffness: 235, mass: 0.55}});
  const under = Math.min(1, raw);
  const over = Math.max(0, raw - 1);
  const scale = 2.15 - 1.15 * under + 0.45 * over;
  const opacityIn = ramp(frame, startFrame, 5);
  const outP = unramp(frame, endFrame - 10, 10);
  const age = frame - startFrame;
  const shakeAmp = age < 26 ? Math.pow(1 - age / 26, 2) * 11 : 0;
  const shake = Math.sin(age * 2.45) * shakeAmp;
  const glow = 0.55 + 0.35 * (1 - under) + 0.08 * Math.sin(Math.max(0, age) / 9);
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top,
        zIndex: 30,
        opacity: Math.min(opacityIn, outP),
        transform: `translate(-50%, -50%) translate3d(${shake.toFixed(2)}px, 0, 0) rotate(${(rotate + (1 - under) * 5).toFixed(2)}deg) scale(${Math.max(0.3, scale * (0.97 + 0.03 * outP)).toFixed(4)})`,
        transformOrigin: '50% 50%',
      }}
    >
      <div
        style={{
          position: 'relative',
          padding: '28px 56px 32px',
          borderRadius: 22,
          backgroundColor: C.crimsonPanel,
          backgroundImage:
            'linear-gradient(180deg, rgba(239, 68, 68, 0.22) 0%, rgba(239, 68, 68, 0.04) 46%, rgba(0, 0, 0, 0) 100%)',
          border: `3px solid ${C.crimson}`,
          boxShadow: `0 0 0 1px rgba(239, 68, 68, 0.55), 0 0 54px rgba(239, 68, 68, ${glow.toFixed(3)}), 0 28px 80px rgba(0, 0, 0, 0.6), inset 0 0 46px rgba(239, 68, 68, 0.22)`,
          whiteSpace: 'nowrap',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 9,
            border: '1px solid rgba(239, 68, 68, 0.4)',
            borderRadius: 13,
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'relative',
            fontFamily: F.sans,
            fontSize,
            fontWeight: 900,
            letterSpacing: '-0.018em',
            lineHeight: 1.08,
            color: '#FFF5F5',
            textAlign: 'center',
            textShadow: '0 3px 20px rgba(0, 0, 0, 0.55)',
          }}
        >
          {text}
        </div>
        {subtitle ? (
          <div
            style={{
              position: 'relative',
              marginTop: 14,
              fontFamily: F.sans,
              fontSize: Math.round(fontSize * 0.5),
              fontWeight: 800,
              letterSpacing: '0.085em',
              lineHeight: 1.2,
              color: C.goldSoft,
              textAlign: 'center',
              textTransform: 'uppercase',
              textShadow: '0 2px 14px rgba(0, 0, 0, 0.55)',
              whiteSpace: 'nowrap',
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
    </div>
  );
};
