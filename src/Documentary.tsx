import React from 'react';
import {ChecklistCard} from './components/ChecklistCard';
import {EmeraldCard} from './components/EmeraldCard';
import {FlowStepRow} from './components/FlowStepRow';
import {GoldRuleCard} from './components/GoldRuleCard';
import {RollingCounterCard} from './components/RollingCounterCard';
import {SequentialPillRow} from './components/SequentialPillRow';
import {SideInfoCard} from './components/SideInfoCard';
import {TiltedAlertStamp} from './components/TiltedAlertStamp';
import {OverlayCue, timeline} from './data/timeline';

/**
 * Fit a single-line stamp headline inside the 1920 px frame.
 * Inter 900 at ~0.56 em average advance + 112 px horizontal padding.
 */
const stampFontSize = (title: string) => {
  const chars = Math.max(12, [...title].length);
  return Math.max(30, Math.min(54, Math.floor((1920 * 0.9 - 112) / (chars * 0.56))));
};

const emeraldFontSize = (title: string) => {
  const chars = Math.max(12, [...title].length);
  return Math.max(28, Math.min(46, Math.floor((1690 - 82) / (chars * 0.5))));
};

/**
 * LAKSHMI LABH - Grandma's 8 Kitchen & Ration Secrets -> Rs.72,000/Yr -> Rs.30.27L.
 * Every HUD overlay below is generated strictly from data/timeline_map.json
 * (converted to frames in src/data/timeline.json). Nothing replaces the photo,
 * and no subtitle or cue-ID text is ever drawn.
 */
export const DocumentaryOverlays: React.FC<{frame: number}> = ({frame: f}) => {
  return (
    <>
      {timeline.overlays.map((ov: OverlayCue, i: number) => {
        switch (ov.type) {
          case 'SideInfoCard':
            return (
              <SideInfoCard
                key={i}
                frame={f}
                startFrame={ov.startFrame}
                endFrame={ov.endFrame}
                title={ov.title}
                subtext={ov.subtitle}
                maxWidth={1180}
              />
            );
          case 'TiltedAlertStamp':
            return (
              <TiltedAlertStamp
                key={i}
                frame={f}
                startFrame={ov.startFrame}
                endFrame={ov.endFrame}
                text={ov.title ?? ''}
                fontSize={stampFontSize(ov.title ?? '')}
                top={540}
              />
            );
          case 'RollingCounterCard':
            return (
              <RollingCounterCard
                key={i}
                frame={f}
                startFrame={ov.startFrame}
                endFrame={ov.endFrame}
                label={ov.label ?? ''}
                from={ov.from ?? 0}
                to={ov.to ?? 0}
                prefix={ov.prefix}
                suffix={ov.suffix}
                pill={ov.pill ?? ''}
                pillColor={ov.pillColor ?? 'emerald'}
                variant="dark"
                minWidth={980}
                bottom={110}
              />
            );
          case 'SequentialPillRow':
            return (
              <SequentialPillRow
                key={i}
                frame={f}
                startFrame={ov.startFrame}
                endFrame={ov.endFrame}
                items={ov.pills ?? []}
                bottom={150}
                staggerFrames={30}
              />
            );
          case 'FlowStepRow':
            return (
              <FlowStepRow
                key={i}
                frame={f}
                startFrame={ov.startFrame}
                endFrame={ov.endFrame}
                steps={ov.steps ?? []}
                bottom={150}
              />
            );
          case 'ChecklistCard':
            return (
              <ChecklistCard
                key={i}
                frame={f}
                startFrame={ov.startFrame}
                endFrame={ov.endFrame}
                title={ov.title}
                tone="emerald"
                left={72}
                bottom={118}
                minWidth={980}
                maxWidth={1280}
                fontSize={30}
                items={(ov.items ?? []).map((it) => ({text: it.text, atFrame: it.atFrame}))}
              />
            );
          case 'EmeraldCard':
            return (
              <EmeraldCard
                key={i}
                frame={f}
                startFrame={ov.startFrame}
                endFrame={ov.endFrame}
                title={ov.title}
                subtext={ov.subtitle}
                left={110}
                bottom={118}
                maxWidth={1700}
                fontSize={emeraldFontSize(ov.title ?? '')}
              />
            );
          case 'GoldRuleCard':
            return (
              <GoldRuleCard
                key={i}
                frame={f}
                startFrame={ov.startFrame}
                endFrame={ov.endFrame}
                title={ov.title ?? ''}
                subtitle={ov.subtitle}
                center
                top={540}
                maxWidth={1640}
                fontSize={56}
              />
            );
          default:
            return null;
        }
      })}
    </>
  );
};
