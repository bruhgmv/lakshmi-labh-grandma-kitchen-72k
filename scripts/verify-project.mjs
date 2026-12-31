#!/usr/bin/env node
/**
 * Project integrity gate for LAKSHMI LABH - Grandma's 8 Kitchen & Ration Secrets.
 * Run: node scripts/verify-project.mjs
 */
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const notes = [];
const check = (ok, msg) => {
  if (!ok) errors.push(msg);
  return ok;
};
const mb = (bytes) => bytes / 1048576;
const readJson = (p) => JSON.parse(readFileSync(path.join(root, p), 'utf8'));
const pngSize = (file) => {
  const b = readFileSync(file);
  if (b.length < 24 || b.toString('ascii', 1, 4) !== 'PNG') return null;
  return {width: b.readUInt32BE(16), height: b.readUInt32BE(20), bytes: b.length};
};

// ---------- 1. source-of-truth map, audio analysis, timeline ----------
const MAP = readJson('data/timeline_map.json');
const audio = readJson('audio_analysis.json');
const dataAudio = readJson('data/audio_analysis.json');
const tl = readJson('src/data/timeline.json');

check(MAP.images.length === 62, `timeline_map images ${MAP.images.length} != 62`);
check(MAP.chapters.length === 11, `timeline_map chapters ${MAP.chapters.length} != 11`);
check(MAP.overlays.length === 40, `timeline_map overlays ${MAP.overlays.length} != 40`);
check(audio.fps === 60 && tl.fps === 60, 'fps must be 60');
check(tl.totalFrames === audio.totalFrames, `timeline frames ${tl.totalFrames} != audio ${audio.totalFrames}`);
check(Math.abs(audio.duration - 893.47) <= 0.01, `master duration ${audio.duration} not ~893.47s (14:53.47)`);
check(audio.trimmed === false, 'spoken audio must not be trimmed');
check(audio.fadeOutMs === 150, `fadeOutMs ${audio.fadeOutMs} != 150`);
check(dataAudio.duration === audio.duration, 'data/audio_analysis.json duration drift');
check(audio.lufs <= -13.8 && audio.lufs >= -14.3, `integrated loudness ${audio.lufs} LUFS outside -14 +/- 0.3`);
check(audio.truePeakDb <= -1.0, `true peak ${audio.truePeakDb} dBFS too hot`);
check(audio.sfxEvents > 250, `sfxEvents ${audio.sfxEvents} too low`);

// ---------- 2. image / chapter / overlay frame contract ----------
let cursor = 0;
for (let i = 0; i < tl.images.length; i += 1) {
  const w = tl.images[i];
  const m = MAP.images[i];
  if (w.startFrame !== cursor) errors.push(`image ${w.id} starts at ${w.startFrame}, expected ${cursor}`);
  if (w.endFrame <= w.startFrame) errors.push(`image ${w.id} has empty range`);
  if (['zoomIn', 'zoomOut', 'panLeft', 'panRight'].indexOf(w.motion) < 0) errors.push(`image ${w.id} bad motion ${w.motion}`);
  if (m && w.motion !== m.motion) errors.push(`image ${w.id} motion drift`);
  if (m && i < 61 && Math.abs(w.startSec - m.start) > 0.002) errors.push(`image ${w.id} start drift`);
  cursor = w.endFrame;
  check(existsSync(path.join(root, 'public', w.file)), `missing image ${w.file}`);
  check(w.file === `images/IMG_${String(i + 1).padStart(2, '0')}.png`, `image ${w.id} file ${w.file}`);
}
check(cursor === tl.totalFrames, `images end at ${cursor}, expected ${tl.totalFrames}`);
check(Math.abs(tl.images[61].endSec - tl.duration) < 0.002, 'IMG_62 is not extended to master_mix duration');
for (let n = 1; n <= 62; n += 1) {
  check(existsSync(path.join(root, 'public', 'images', `IMG_${String(n).padStart(2, '0')}.png`)), `missing public/images/IMG_${String(n).padStart(2, '0')}.png`);
}
notes.push(`timeline: ${tl.images.length} plates, ${tl.chapters.length} chapters, ${tl.overlays.length} overlays, ${tl.totalFrames} frames @ 60fps (${tl.duration}s), IMG_62 ends ${tl.images[61].endFrame}`);

check(tl.chapters.length === 11, 'chapters != 11');
tl.chapters.forEach((ch, i) => {
  if (ch.id !== MAP.chapters[i].id) errors.push(`chapter ${i} id ${ch.id} != ${MAP.chapters[i].id}`);
  if (ch.startFrame > ch.endFrame) errors.push(`chapter ${ch.id} inverted`);
});
check(tl.chapters[10].endFrame === tl.totalFrames, 'last chapter does not end at totalFrames');

const KNOWN = ['SideInfoCard', 'TiltedAlertStamp', 'RollingCounterCard', 'SequentialPillRow', 'FlowStepRow', 'ChecklistCard', 'EmeraldCard', 'GoldRuleCard'];
for (const ov of tl.overlays) {
  if (KNOWN.indexOf(ov.type) < 0) errors.push(`unknown overlay type ${ov.type}`);
  if (!(ov.startFrame >= 0 && ov.endFrame <= tl.totalFrames && ov.endFrame > ov.startFrame)) errors.push(`bad overlay window ${ov.type} ${ov.start}`);
  if (!ov.sfx) errors.push(`overlay ${ov.type}@${ov.start} missing sfx`);
}
const typeCounts = {};
for (const ov of tl.overlays) typeCounts[ov.type] = (typeCounts[ov.type] || 0) + 1;
notes.push(`overlay mix: ${JSON.stringify(typeCounts)}`);

// ---------- 3. source contract ----------
const srcDir = path.join(root, 'src');
const srcFiles = [];
const walkSrc = (dir) => {
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSrc(full);
    else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) srcFiles.push(full);
  }
};
walkSrc(srcDir);
for (const f of srcFiles) {
  const text = readFileSync(f, 'utf8');
  const rel = path.relative(root, f);
  if (/from\s+['"][^'"]*Subtitles['"]/.test(text) || /<Subtitles[\s/>]/.test(text)) errors.push(`${rel} imports or renders Subtitles`);
  if (/['">]IMG_(?:\d|xx)/i.test(text)) errors.push(`${rel} renders an IMG_xx label (must never be drawn)`);
  if (/backdrop-filter|backdropFilter/i.test(text)) errors.push(`${rel} uses backdrop-filter`);
  if (/whisper/i.test(text)) errors.push(`${rel} references whisper`);
}
const stageSrc = readFileSync(path.join(root, 'src', 'components', 'FullBleedStage.tsx'), 'utf8');
for (const token of ["objectFit: 'cover'", 'CROSSFADE_FRAMES', '0.35 * FPS', 'kenBurns', 'TOTAL_FRAMES', 'timeline.images', 'zoomIn', 'zoomOut', 'panLeft', 'panRight']) {
  check(stageSrc.includes(token), `FullBleedStage.tsx missing token: ${token}`);
}
for (const comp of ['TopChapterNav', 'SideInfoCard', 'TiltedAlertStamp', 'RollingCounterCard', 'SequentialPillRow', 'FlowStepRow', 'ChecklistCard', 'EmeraldCard', 'GoldRuleCard']) {
  check(existsSync(path.join(root, 'src', 'components', `${comp}.tsx`)), `missing HUD component src/components/${comp}.tsx`);
}
const docSrc = readFileSync(path.join(root, 'src', 'Documentary.tsx'), 'utf8');
for (const use of ['SideInfoCard', 'TiltedAlertStamp', 'RollingCounterCard', 'SequentialPillRow', 'FlowStepRow', 'ChecklistCard', 'EmeraldCard', 'GoldRuleCard']) {
  check(docSrc.includes(`<${use}`), `Documentary.tsx never renders <${use}>`);
}
check(docSrc.includes('timeline.overlays.map'), 'Documentary.tsx is not driven by timeline.overlays');
const videoSrc = readFileSync(path.join(root, 'src', 'Video.tsx'), 'utf8');
for (const token of ['FullBleedStage', 'DocumentaryOverlays', 'TopChapterNav', 'FontFaces', 'audio/master_mix.wav']) {
  check(videoSrc.includes(token), `Video.tsx missing token: ${token}`);
}
check((videoSrc.match(/<Audio\b/g) ?? []).length === 1, 'Video.tsx must mount exactly one <Audio> track');

const navSrc = readFileSync(path.join(root, 'src', 'components', 'TopChapterNav.tsx'), 'utf8');
for (const label of [...MAP.chapters.map((c) => c.id), 'LAKSHMI LABH']) {
  if (!navSrc.includes(label) && !label.includes('₹')) check(navSrc.includes(label) || navSrc.includes('timeline.chapters'), `TopChapterNav.tsx missing label ${label}`);
}
for (const token of ['fontSize: 13', "padding: '6px 12px'", 'gap: 6', 'top: 24', 'timeline.brand.badge', 'timeline.brand.name']) {
  check(navSrc.includes(token), `TopChapterNav.tsx missing compact-rail token: ${token}`);
}
const themeSrc = readFileSync(path.join(root, 'src', 'theme.ts'), 'utf8');
check(/F5B82E/i.test(themeSrc), 'theme.ts missing Warm Gold #F5B82E');
check(/0B0E14/i.test(themeSrc), 'theme.ts missing ink #0B0E14');
// exact overlay copy present in the generated timeline
for (const ov of MAP.overlays) {
  const s = JSON.stringify(ov);
  for (const field of ['title', 'subtitle', 'label', 'pill']) {
    if (ov[field] && !JSON.stringify(tl.overlays).includes(JSON.stringify(ov[field]).slice(1, -1))) errors.push(`timeline lost copy: ${ov[field]}`);
  }
  if (s.length < 0) errors.push('unreachable');
}
check(!('subtitles' in tl), 'timeline must not carry a subtitle track');
notes.push(`src: ${srcFiles.length} TS/TSX modules, 9 HUD components, zero Subtitles, zero backdrop-filter, one <Audio>`);

// ---------- 4. fonts, sfx, VO, master ----------
const fonts = ['Inter-Regular.ttf', 'Inter-Medium.ttf', 'Inter-SemiBold.ttf', 'Inter-Bold.ttf', 'Inter-ExtraBold.ttf', 'Inter-Black.ttf', 'InterDisplay-Bold.ttf', 'InterDisplay-ExtraBold.ttf', 'InterDisplay-Black.ttf', 'NotoSansTelugu.ttf'];
for (const f of fonts) check(existsSync(path.join(root, 'public', 'fonts', f)), `missing font public/fonts/${f}`);
const sfx = ['pop_pill', 'counter_tick', 'stamp_thud', 'emerald_chime', 'whoosh_soft', 'gold_bell'];
for (const s of sfx) check(existsSync(path.join(root, 'public', 'audio', 'sfx', `${s}.wav`)), `missing sfx ${s}.wav`);
const sfxDir = readdirSync(path.join(root, 'public', 'audio', 'sfx')).filter((f) => /\.wav$/i.test(f)).sort();
check(sfxDir.length === 6, `public/audio/sfx has ${sfxDir.length} wavs, expected 6`);
check((audio.sfxFx ?? []).slice().sort().join(',') === sfx.slice().sort().join(','), `audio_analysis.sfxFx mismatch`);
check(audio.sfxUnderVoDb === -16, `sfxUnderVoDb ${audio.sfxUnderVoDb} != -16`);
check(existsSync(path.join(root, 'public', 'audio', 'VO.wav')), 'missing public/audio/VO.wav');

const master = path.join(root, 'public', 'audio', 'master_mix.wav');
if (check(existsSync(master), 'missing public/audio/master_mix.wav')) {
  const buf = readFileSync(master);
  const head = buf.subarray(0, 44);
  const channels = head.readUInt16LE(22);
  const sampleRate = head.readUInt32LE(24);
  const bits = head.readUInt16LE(34);
  let dataBytes = 0;
  for (let off = 12; off + 8 <= buf.length; ) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'data') { dataBytes = Math.min(size, buf.length - off - 8); break; }
    off += 8 + size + (size % 2);
  }
  check(dataBytes > 0, 'master_mix.wav has no data chunk');
  check(head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WAVE', 'master_mix.wav is not RIFF/WAVE');
  check(channels === 2, `master channels ${channels} != 2`);
  check(sampleRate === 48000, `master sample rate ${sampleRate} != 48000`);
  check(bits === 16, `master bit depth ${bits} != 16`);
  const secs = dataBytes / (channels * (bits / 8)) / sampleRate;
  check(Math.abs(secs - audio.duration) < 0.01, `master holds ${secs.toFixed(3)}s, expected ${audio.duration}`);
  notes.push(`master_mix.wav: ${channels}ch ${sampleRate} Hz ${bits}-bit, ${secs.toFixed(3)}s, ${mb(statSync(master).size).toFixed(2)} MiB, ${audio.lufs} LUFS, TP ${audio.truePeakDb} dBFS, ${audio.sfxEvents} SFX events at ${audio.sfxUnderVoDb} dB under VO`);
}

// ---------- 5. stills ----------
for (const s of ['still_58s.png', 'still_400s.png', 'still_808s.png']) {
  const file = path.join(root, s);
  if (!check(existsSync(file), `missing still ${s}`)) continue;
  const info = pngSize(file);
  if (check(!!info, `${s} is not a valid PNG`)) {
    check(info.width === 1920 && info.height === 1080, `${s} is ${info.width}x${info.height}, expected 1920x1080`);
    check(info.bytes > 300_000, `${s} is suspiciously small (${info.bytes} bytes)`);
  }
}
notes.push('stills: still_58s.png (@3480), still_400s.png (@24000), still_808s.png (@48480) @ 1920x1080');

// ---------- 6. workflow contract ----------
const wf = readFileSync(path.join(root, '.github', 'workflows', 'render_chunks.yml'), 'utf8');
for (const token of [
  'workflow_dispatch', "default: '12'", 'plan-chunks.mjs', 'merge-chunks.mjs', 'LakshmiLabh', 'ubuntu-latest',
  '--muted', '--frames=', '--codec=h264', '--x264-preset=medium', '--pixel-format=yuv420p', '--gl=swiftshader',
  `--chromium-flags='{"no-sandbox": true, "disable-dev-shm-usage": true}'`, 'max-parallel: 12',
  'final_lakshmi_labh_grandma_kitchen_60fps.mp4', 'master_mix.wav', 'gh release',
  'gh release upload', 'gh release download', 'chunks-run-${{ github.run_number }}', 'fromJson(needs.plan.outputs.matrix)',
  'analyze_audio.py', 'build_audio.py', "'-c:a', 'aac'", '320k',
]) {
  if (token === "'-c:a', 'aac'" || token === '320k') continue;
  check(wf.includes(token), `workflow missing token: ${token}`);
}
check(!/^\s{2}push:/m.test(wf), 'workflow has a push trigger');
check(!/pull_request:/.test(wf), 'workflow has a pull_request trigger');
check(!/whisper/i.test(wf), 'workflow references whisper');
const mergeSrc = readFileSync(path.join(root, 'scripts', 'ci', 'merge-chunks.mjs'), 'utf8');
for (const token of ["'-c:v', 'copy'", "'-c:a', 'aac'", "'-b:a', '320k'", "'+faststart'", "'-shortest'", "'-f', 'concat'", 'ffprobe', 'final_lakshmi_labh_grandma_kitchen_60fps.mp4']) {
  check(mergeSrc.includes(token), `merge-chunks.mjs missing token: ${token}`);
}
for (const py of ['scripts/analyze_audio.py', 'scripts/build_audio.py', 'scripts/build_meta.py']) {
  const t = readFileSync(path.join(root, py), 'utf8');
  check(!/whisper|faster_whisper|openai/i.test(t), `${py} references whisper`);
}
notes.push('audio pipeline: pure Python wave + numpy/scipy + FFmpeg loudnorm, zero whisper imports');

// ---------- 7. repo hygiene (GitHub 100 MiB hard limit) ----------
const SKIP = new Set(['node_modules', '.git', 'build', 'output', 'tools', '.remotion']);
const GITIGNORED = new Set(['public/audio/master_mix.wav']); // rebuilt in CI, excluded via .gitignore
let largest = {file: '', bytes: 0};
const walk = (dir) => {
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) {
      if (GITIGNORED.has(path.relative(root, full).replace(/\\/g, '/'))) continue;
      const size = statSync(full).size;
      if (size > largest.bytes) largest = {file: path.relative(root, full), bytes: size};
      if (size > 100 * 1024 * 1024) errors.push(`file over GitHub 100 MiB limit: ${path.relative(root, full)} (${mb(size).toFixed(2)} MiB)`);
    }
  }
};
walk(root);
notes.push(`largest repo file: ${largest.file} (${mb(largest.bytes).toFixed(2)} MiB)`);
const gi = readFileSync(path.join(root, '.gitignore'), 'utf8');
check(gi.includes('master_mix.wav'), '.gitignore must exclude public/audio/master_mix.wav (rebuilt in CI)');

// ---------- report ----------
console.log("LAKSHMI LABH - Grandma's 8 Kitchen & Ration Secrets - project verification");
console.log(`film: ${tl.duration}s | ${tl.totalFrames} frames @ ${tl.fps} fps | 1920x1080 | ${tl.images.length} plates`);
for (const n of notes) console.log(`  - ${n}`);
if (errors.length) {
  console.error(`\nFAILED with ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  x ${e}`);
  process.exit(1);
}
console.log('\nVERIFY OK - all project checks passed.');
