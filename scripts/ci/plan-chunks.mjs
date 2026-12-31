#!/usr/bin/env node
/**
 * Splits the film into N contiguous, inclusive frame ranges for parallel runners.
 *
 * Usage: node scripts/ci/plan-chunks.mjs --chunks=12 [--fps=60] [--crf=15]
 * Emits `matrix`, `count`, `total`, `crf`, `fps` to $GITHUB_OUTPUT when set.
 */
import {appendFileSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : process.env[name.toUpperCase()] ?? fallback;
};

const chunks = Number(arg('chunks', '12'));
const fps = Number(arg('fps', '60'));
const crf = Number(arg('crf', '15'));
const analysis = JSON.parse(readFileSync(path.join(root, 'audio_analysis.json'), 'utf8'));
const total = Number(analysis.totalFrames);
const authoredFps = Number(analysis.fps);

const fail = (msg) => {
  console.error(`plan-chunks: ${msg}`);
  process.exit(1);
};

if (!Number.isInteger(chunks) || chunks < 1 || chunks > 40) fail('chunks must be an integer between 1 and 40');
if (!Number.isInteger(fps) || fps < 1 || fps > 120) fail('fps must be an integer between 1 and 120');
if (!Number.isFinite(crf) || crf < 0 || crf > 51) fail('crf must be between 0 and 51');
if (!Number.isInteger(total) || total < 2) fail(`audio_analysis.json has invalid totalFrames=${total}`);
if (chunks > total) fail(`chunks (${chunks}) exceeds totalFrames (${total})`);

const base = Math.floor(total / chunks);
const remainder = total % chunks;
const include = [];
let cursor = 0;
for (let i = 0; i < chunks; i += 1) {
  const len = base + (i < remainder ? 1 : 0);
  const start = cursor;
  const end = cursor + len - 1;
  cursor = end + 1;
  include.push({index: i + 1, start, end, frames: len});
}
if (cursor !== total) fail(`internal error: cursor ${cursor} != total ${total}`);
if (include[0].start !== 0 || include[include.length - 1].end !== total - 1) fail('ranges do not cover the film');
for (let i = 1; i < include.length; i += 1) {
  if (include[i].start !== include[i - 1].end + 1) fail(`gap between chunks ${i} and ${i + 1}`);
}

const matrix = JSON.stringify(include);
const lines = [
  `matrix=${matrix}`,
  `count=${chunks}`,
  `total=${total}`,
  `fps=${fps}`,
  `crf=${crf}`,
];
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);

console.log(`totalFrames=${total} authoredFps=${authoredFps} fps=${fps} crf=${crf} chunks=${chunks}`);
for (const c of include) {
  console.log(`  chunk ${String(c.index).padStart(2, '0')}: frames ${c.start}-${c.end} (${c.frames} frames, ${(c.frames / authoredFps).toFixed(2)}s)`);
}
if (process.env.GITHUB_OUTPUT) console.log(`matrix=${matrix}`);
