import React, {useMemo} from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {FPS, MotionKind, TOTAL_FRAMES, timeline} from '../data/timeline';
import {C} from '../theme';

export type StageWindow = {
  n: number;
  id: string;
  file: string;
  motion: MotionKind;
  startFrame: number;
  endFrame: number;
};

/** 0.35 s at 60 fps = 21 frames of cross-dissolve between full-bleed plates. */
export const CROSSFADE_FRAMES = Math.round(0.35 * FPS);

/**
 * Full-bleed schedule: IMG_01..IMG_62 strictly from data/timeline_map.json.
 * IMG_62 starts at 885.0 s and is extended to the exact end of master_mix.wav.
 */
export const buildStageWindows = (): StageWindow[] => {
  const windows: StageWindow[] = timeline.images.map((im) => ({
    n: im.n,
    id: im.id,
    file: im.file,
    motion: im.motion,
    startFrame: im.startFrame,
    endFrame: Math.min(im.endFrame, TOTAL_FRAMES),
  }));
  for (let i = 0; i < windows.length; i += 1) {
    windows[i].startFrame = i === 0 ? 0 : windows[i - 1].endFrame;
  }
  windows[windows.length - 1].endFrame = TOTAL_FRAMES;
  return windows;
};

type Motion = {scale: number; tx: number; ty: number};

/**
 * Slow Ken Burns keyframes driven by the per-image `motion` field.
 * Scale stays within 1.00 -> 1.075 so the plate never leaves the frame.
 */
export const kenBurns = (motion: MotionKind, progress: number): Motion => {
  const t = Math.min(1, Math.max(0, progress));
  const e = t * t * (3 - 2 * t);
  switch (motion) {
    case 'zoomIn':
      return {scale: 1.0 + 0.075 * e, tx: -0.55 * e, ty: -0.3 * e};
    case 'zoomOut':
      return {scale: 1.075 - 0.075 * e, tx: 0.45 - 0.85 * e, ty: -0.2 + 0.35 * e};
    case 'panLeft':
      return {scale: 1.075, tx: 2.0 - 4.0 * e, ty: 0.25 - 0.45 * e};
    case 'panRight':
    default:
      return {scale: 1.075, tx: -2.0 + 4.0 * e, ty: -0.2 + 0.4 * e};
  }
};

const PlateLayer: React.FC<{w: StageWindow; frame: number; opacity: number}> = ({w, frame, opacity}) => {
  const dur = Math.max(1, w.endFrame - w.startFrame);
  const progress = Math.min(1, Math.max(0, (frame - w.startFrame) / dur));
  const m = kenBurns(w.motion, progress);
  return (
    <AbsoluteFill style={{opacity}}>
      <Img
        src={staticFile(w.file)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '50% 50%',
          transform: `translate3d(${m.tx.toFixed(3)}%, ${m.ty.toFixed(3)}%, 0) scale(${m.scale.toFixed(4)})`,
          transformOrigin: '50% 50%',
          filter: 'saturate(1.05) contrast(1.02)',
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * Full-bleed 1920x1080 stage: every IMG_xx is object-fit: cover, keeps drifting
 * under Ken Burns, and cross-dissolves over 0.35 s into the next plate.
 * The photo stays visible behind every HUD overlay; only light legibility
 * gradients are layered on top.
 */
export const FullBleedStage: React.FC<{frame: number}> = ({frame}) => {
  const windows = useMemo(buildStageWindows, []);
  const f = Math.min(TOTAL_FRAMES - 1, Math.max(0, frame));
  let idx = windows.findIndex((w) => f >= w.startFrame && f < w.endFrame);
  if (idx < 0) idx = windows.length - 1;
  const cur = windows[idx];
  const prev = idx > 0 ? windows[idx - 1] : undefined;
  const sinceCut = f - cur.startFrame;
  const fade = prev && sinceCut < CROSSFADE_FRAMES ? 1 - sinceCut / CROSSFADE_FRAMES : 0;
  const prevOpacity = fade * fade * (3 - 2 * fade);
  return (
    <AbsoluteFill style={{backgroundColor: C.ink, overflow: 'hidden'}}>
      <PlateLayer w={cur} frame={f} opacity={1} />
      {prev && prevOpacity > 0.001 ? <PlateLayer w={prev} frame={f} opacity={prevOpacity} /> : null}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(4, 7, 12, 0.52) 0%, rgba(4, 7, 12, 0.16) 12%, rgba(4, 7, 12, 0) 23%)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(0deg, rgba(4, 7, 12, 0.54) 0%, rgba(4, 7, 12, 0.16) 19%, rgba(4, 7, 12, 0) 34%)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 88% 84% at 50% 48%, rgba(0, 0, 0, 0) 58%, rgba(3, 5, 9, 0.32) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
