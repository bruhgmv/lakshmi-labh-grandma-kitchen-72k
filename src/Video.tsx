import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {FullBleedStage} from './components/FullBleedStage';
import {TopChapterNav} from './components/TopChapterNav';
import {DocumentaryOverlays} from './Documentary';
import {FontFaces} from './fonts';
import {C, H, W} from './theme';

/**
 * LAKSHMI LABH — Padma's ₹2,000 Secret Savings → ₹45 Lakh House.
 * Full-bleed documentary cut: 1920x1080 @ 60 fps.
 * Every IMG_01..IMG_56 stays full-bleed behind the HUD (object-fit: cover,
 * Ken Burns 1.00 → 1.07, 0.35 s cross-dissolves). Zero subtitles on screen.
 * One audio track only: public/audio/master_mix.wav.
 */
export const Video: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{backgroundColor: C.ink, width: W, height: H, overflow: 'hidden'}}>
      <FontFaces />
      <Audio src={staticFile('audio/master_mix.wav')} />
      <FullBleedStage frame={frame} />
      <DocumentaryOverlays frame={frame} />
      <TopChapterNav frame={frame} />
    </AbsoluteFill>
  );
};
