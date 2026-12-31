import React from 'react';
import {spring} from 'remotion';
import {C, EASE_OUT, F, FPS, ramp, unramp} from '../theme';
import {FROST_SHEEN, visible} from './hudKit';

export type FlowStepRowProps = {
  frame: number;
  startFrame: number;
  endFrame: number;
  /** Three boxes, e.g. A -> B -> C. */
  steps: string[];
  /** Glyphs between boxes; defaults to ['→', '→']. */
  connectors?: string[];
  /** Frames between each box lighting up. */
  stepDelay?: number;
  bottom?: number;
  top?: number;
};

/**
 * Three-box flow row (A → B → C). Each box pops and lights in sequence;
 * the final box carries the emerald result accent.
 */
export const FlowStepRow: React.FC<FlowStepRowProps> = ({
  frame,
  startFrame,
  endFrame,
  steps,
  connectors,
  stepDelay = 36,
  bottom = 132,
  top,
}) => {
  if (!visible(frame, startFrame, endFrame)) return null;
  const enter = ramp(frame, startFrame, 10, EASE_OUT);
  const exit = unramp(frame, endFrame - 12, 12);
  const opacity = Math.min(enter, exit);
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top,
        bottom: top === undefined ? bottom : undefined,
        opacity,
        transform: `translateX(-50%) translateY(${(1 - enter) * 22 - (1 - exit) * 12}px) scale(${0.97 + 0.03 * enter})`,
        transformOrigin: '50% 100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        whiteSpace: 'nowrap',
        zIndex: 22,
      }}
    >
      {steps.map((label, i) => {
        const litAt = startFrame + i * stepDelay;
        const lit = frame >= litAt;
        const sp = lit ? spring({frame: frame - litAt, fps: FPS, config: {damping: 12, stiffness: 210, mass: 0.6}}) : 0;
        const litP = Math.min(1.1, Math.max(0, sp));
        const isResult = i === steps.length - 1;
        const border = lit
          ? isResult
            ? C.emerald
            : 'rgba(245, 184, 46, 0.88)'
          : 'rgba(255, 255, 255, 0.14)';
        const bg = lit ? (isResult ? C.emeraldPanel : C.panel) : 'rgba(14, 18, 26, 0.6)';
        const shadow = lit
          ? isResult
            ? '0 0 36px rgba(16, 185, 129, 0.3), 0 22px 60px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(190, 255, 225, 0.14)'
            : '0 0 26px rgba(245, 184, 46, 0.16), 0 22px 60px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.07)'
          : '0 16px 44px rgba(0, 0, 0, 0.34)';
        const sheen = isResult && lit ? 'linear-gradient(180deg, rgba(16, 185, 129, 0.2) 0%, rgba(16, 185, 129, 0) 55%)' : FROST_SHEEN;
        const connBefore = i > 0 ? (connectors && connectors[i - 1]) || '→' : null;
        const connAt = startFrame + i * stepDelay - stepDelay * 0.38;
        const connLit = frame >= connAt;
        const connP = connLit ? ramp(frame, connAt, 10, EASE_OUT) : 0;
        const isPlus = connBefore === '+';
        return (
          <React.Fragment key={label}>
            {connBefore ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 58,
                  fontFamily: F.sans,
                  fontSize: isPlus ? 54 : 46,
                  fontWeight: 800,
                  lineHeight: 1,
                  color: isPlus
                    ? 'rgba(255, 255, 255, 0.92)'
                    : connLit
                      ? C.gold
                      : 'rgba(255, 255, 255, 0.36)',
                  opacity: isPlus ? 0.35 + 0.65 * connP : 0.55 + 0.45 * connP,
                  transform: `scale(${(0.7 + 0.3 * connP).toFixed(4)})`,
                  textShadow: connLit && !isPlus ? '0 0 18px rgba(245, 184, 46, 0.55)' : 'none',
                }}
              >
                {connBefore}
              </span>
            ) : null}
            <div
              style={{
                padding: '22px 31px',
                borderRadius: 20,
                border: `1.5px solid ${border}`,
                backgroundColor: bg,
                backgroundImage: sheen,
                boxShadow: shadow,
                transform: `scale(${(0.93 + 0.07 * litP).toFixed(4)})`,
                transformOrigin: '50% 50%',
                opacity: 0.55 + 0.45 * Math.min(1, litP),
              }}
            >
              <span
                style={{
                  display: 'block',
                  fontFamily: F.sans,
                  fontSize: 33,
                  fontWeight: 800,
                  letterSpacing: '-0.015em',
                  lineHeight: 1.1,
                  color: lit ? '#FFFFFF' : 'rgba(255, 255, 255, 0.5)',
                  textShadow: lit ? '0 2px 16px rgba(0, 0, 0, 0.4)' : 'none',
                }}
              >
                {label}
              </span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};
