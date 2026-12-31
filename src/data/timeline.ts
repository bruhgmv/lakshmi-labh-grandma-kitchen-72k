import raw from './timeline.json';

export type MotionKind = 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight';

export type ImageCue = {
  n: number;
  id: string;
  file: string;
  motion: MotionKind;
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
};

export type ChapterCue = {
  id: string;
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
};

export type ChecklistItemCue = {at: number; atFrame: number; text: string};

export type OverlayCue = {
  start: number;
  end: number;
  startFrame: number;
  endFrame: number;
  type:
    | 'SideInfoCard'
    | 'TiltedAlertStamp'
    | 'RollingCounterCard'
    | 'SequentialPillRow'
    | 'FlowStepRow'
    | 'ChecklistCard'
    | 'EmeraldCard'
    | 'GoldRuleCard';
  title?: string;
  subtitle?: string;
  label?: string;
  from?: number;
  to?: number;
  prefix?: string;
  suffix?: string;
  pill?: string;
  pillColor?: 'emerald' | 'gold' | 'crimson';
  steps?: string[];
  pills?: string[];
  items?: ChecklistItemCue[];
  sfx?: string;
};

export type Timeline = {
  brand: {badge: string; name: string};
  duration: number;
  fps: number;
  totalFrames: number;
  chapters: ChapterCue[];
  images: ImageCue[];
  overlays: OverlayCue[];
};

export const timeline = raw as unknown as Timeline;
export const TOTAL_FRAMES = timeline.totalFrames;
export const DURATION = timeline.duration;
export const FPS = timeline.fps;

/** Seconds -> film frame at 60 fps. */
export const T = (sec: number) => Math.min(TOTAL_FRAMES, Math.max(0, Math.round(sec * FPS)));

export const findImageAtFrame = (frame: number): ImageCue | undefined =>
  timeline.images.find((im) => frame >= im.startFrame && frame < im.endFrame);

export const findChapterAtFrame = (frame: number): {cue: ChapterCue; index: number} => {
  const chapters = timeline.chapters;
  for (let i = chapters.length - 1; i >= 0; i -= 1) {
    if (frame >= chapters[i].startFrame) return {cue: chapters[i], index: i};
  }
  return {cue: chapters[0], index: 0};
};
