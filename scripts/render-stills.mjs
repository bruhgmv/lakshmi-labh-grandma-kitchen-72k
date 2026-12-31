#!/usr/bin/env node
/**
 * Render inspection stills for LAKSHMI LABH (Grandma's Kitchen 72K).
 *   node scripts/render-stills.mjs            -> 3 full-res stills at project root (@ 58s, 400s, 808s)
 *   node scripts/render-stills.mjs --qa       -> also half-res QA stills into build/qa/
 *   node scripts/render-stills.mjs --only=58s,400s
 */
import {spawn} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tl = JSON.parse(readFileSync(path.join(root, 'src', 'data', 'timeline.json'), 'utf8'));
const at = (sec) => Math.min(tl.totalFrames - 1, Math.round(sec * tl.fps));

const STILLS = [
  {key: '58s', out: 'still_58s.png', frame: at(58), note: 'HOOK rolling counter mid-roll (00:58) + 11-pill top bar'},
  {key: '400s', out: 'still_400s.png', frame: at(400), note: 'SECRET #4 gas checklist ticking (06:40)'},
  {key: '808s', out: 'still_808s.png', frame: at(808), note: 'CORPUS counter rolling to Rs.30,27,000 (13:28)'},
];

const QA = [
  {name: 'qa_01_card.png', sec: 6},
  {name: 'qa_02_stamp.png', sec: 20},
  {name: 'qa_03_counter_landed.png', sec: 64},
  {name: 'qa_04_flow.png', sec: 76},
  {name: 'qa_05_gold.png', sec: 90},
  {name: 'qa_06_emerald.png', sec: 137},
  {name: 'qa_07_pills.png', sec: 198},
  {name: 'qa_08_secret1_counter.png', sec: 211},
  {name: 'qa_09_checklist_a.png', sec: 390},
  {name: 'qa_10_checklist_b.png', sec: 412},
  {name: 'qa_11_share.png', sec: 878},
  {name: 'qa_12_end.png', sec: tl.duration - 0.5},
];

const args = process.argv.slice(2);
const qa = args.includes('--qa');
const onlyArg = args.find((a) => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice('--only='.length).split(',') : null;
const filterArg = args.find((a) => a.startsWith('--filter='));
const filter = filterArg ? filterArg.slice('--filter='.length).toLowerCase() : null;

const cli = path.join(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
if (!existsSync(cli)) {
  console.error('Remotion CLI not found. Run npm install first.');
  process.exit(1);
}

const runStill = (frame, out, scale) =>
  new Promise((resolve, reject) => {
    const argv = [
      cli,
      'still',
      'src/index.ts',
      'LakshmiLabh',
      out,
      `--frame=${frame}`,
      '--gl=swiftshader',
      '--image-format=png',
      '--overwrite',
      '--log=error',
      `--scale=${scale}`,
      '--chromium-flags={"no-sandbox": true, "disable-dev-shm-usage": true}',
    ];
    const t0 = Date.now();
    const child = spawn(process.execPath, argv, {cwd: root, stdio: ['ignore', 'ignore', 'pipe']});
    let err = '';
    child.stderr.on('data', (d) => {
      err += d.toString();
      if (err.length > 8000) err = err.slice(-8000);
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`still failed for frame ${frame} -> ${out}\n${err}`));
      console.log(`  ok ${path.basename(out)} (frame ${frame}, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      resolve();
    });
  });

const anyFilter = Boolean(filter);
const jobs = [];
for (const s of STILLS) {
  if (only && !only.includes(s.key)) continue;
  if (filter && !`${s.key} ${s.out}`.toLowerCase().includes(filter)) continue;
  jobs.push({frame: s.frame, out: path.join(root, s.out), scale: 1, label: s.note});
}
if ((qa || anyFilter) && (!only || only.includes('qa') || only.some((o) => o.startsWith('qa_')))) {
  const dir = path.join(root, 'build', 'qa');
  mkdirSync(dir, {recursive: true});
  for (const q of QA) {
    if (only && !only.includes('qa') && !only.some((o) => q.name.startsWith(o))) continue;
    if (filter && !q.name.toLowerCase().includes(filter)) continue;
    jobs.push({frame: at(q.sec), out: path.join(dir, q.name), scale: 0.5, label: `QA ${q.name}`});
  }
}

const CONCURRENCY = Number(process.env.STILL_CONCURRENCY || 1);
console.log(`Rendering ${jobs.length} still(s) with concurrency ${CONCURRENCY}...`);
for (const j of jobs) console.log(`- ${path.relative(root, j.out)} @ frame ${j.frame} - ${j.label}`);

let next = 0;
const worker = async () => {
  while (next < jobs.length) {
    const j = jobs[next++];
    await runStill(j.frame, j.out, j.scale);
  }
};
const results = await Promise.allSettled(Array.from({length: Math.min(CONCURRENCY, jobs.length)}, () => worker()));
const failed = results.filter((r) => r.status === 'rejected');
for (const f of failed) console.error(String(f.reason));
if (failed.length) process.exit(1);
console.log('Done.');
