import {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

type Face = {family: string; file: string; weight: string; style: 'normal' | 'italic'};

// Inter 4.1 (static TTFs, bundled locally) + Noto Sans Telugu for the source-language glyphs.
const FACES: Face[] = [
  {family: 'Inter', file: 'fonts/Inter-Regular.ttf', weight: '400', style: 'normal'},
  {family: 'Inter', file: 'fonts/Inter-Medium.ttf', weight: '500', style: 'normal'},
  {family: 'Inter', file: 'fonts/Inter-SemiBold.ttf', weight: '600', style: 'normal'},
  {family: 'Inter', file: 'fonts/Inter-Bold.ttf', weight: '700', style: 'normal'},
  {family: 'Inter', file: 'fonts/Inter-ExtraBold.ttf', weight: '800', style: 'normal'},
  {family: 'Inter', file: 'fonts/Inter-Black.ttf', weight: '900', style: 'normal'},
  {family: 'Inter Display', file: 'fonts/InterDisplay-Bold.ttf', weight: '700', style: 'normal'},
  {family: 'Inter Display', file: 'fonts/InterDisplay-ExtraBold.ttf', weight: '800', style: 'normal'},
  {family: 'Inter Display', file: 'fonts/InterDisplay-Black.ttf', weight: '900', style: 'normal'},
  {family: 'Noto Sans Telugu', file: 'fonts/NotoSansTelugu.ttf', weight: '100 900', style: 'normal'},
];

const LOADS = [
  '400 24px "Inter"',
  '500 24px "Inter"',
  '600 24px "Inter"',
  '700 24px "Inter"',
  '800 24px "Inter"',
  '900 24px "Inter"',
  '700 24px "Inter Display"',
  '800 24px "Inter Display"',
  '900 24px "Inter Display"',
  '400 24px "Noto Sans Telugu"',
  '700 24px "Noto Sans Telugu"',
];

/**
 * Injects @font-face declarations for the locally bundled Inter / Inter Display /
 * Noto Sans Telugu faces and blocks Remotion's capture until each one is decoded.
 * No network fonts, ever.
 */
export const FontFaces: React.FC = () => {
  const [handle] = useState(() => delayRender('lakshmi-labh: bundled fonts'));
  useEffect(() => {
    const css = FACES.map((f) => {
      const url = staticFile(f.file);
      return `@font-face{font-family:'${f.family}';src:url('${url}') format('truetype');font-weight:${f.weight};font-style:${f.style};font-display:block;}`;
    }).join('\n');
    const style = document.createElement('style');
    style.setAttribute('data-lakshmi-labh-fonts', 'true');
    style.textContent = css;
    document.head.appendChild(style);
    let cancelled = false;
    Promise.all(LOADS.map((l) => document.fonts.load(l)))
      .then(() => document.fonts.ready)
      .then(() => {
        if (!cancelled) continueRender(handle);
      })
      .catch(() => {
        if (!cancelled) continueRender(handle);
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);
  return null;
};
