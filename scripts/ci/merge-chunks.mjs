#!/usr/bin/env node
/**
 * Lossless merge of ordered chunk files + master audio mux + ffprobe verification.
 *
 * Usage: node scripts/ci/merge-chunks.mjs [--dir=build/chunks] [--fps=60] [--chunks=12]
 * Output: build/final/final_lakshmi_labh_grandma_kitchen_60fps.mp4
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : process.env[name.toUpperCase()] ?? fallback;
};
const fail = (msg) => {
  console.error(`merge-chunks: ${msg}`);
  process.exit(1);
};
const run = (cmd, args) => {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, {cwd: root, stdio: 'inherit'});
  if (r.error) fail(`spawn ${cmd}: ${r.error.message}`);
  if (r.status !== 0) fail(`${cmd} exited with ${r.status}`);
};

const analysis = JSON.parse(readFileSync(path.join(root, 'audio_analysis.json'), 'utf8'));
const chunkDir = path.resolve(root, arg('dir', 'build/chunks'));
const audio = path.join(root, 'public', 'audio', 'master_mix.wav');
const outDir = path.join(root, 'build', 'final');
const finalFile = path.join(outDir, 'final_lakshmi_labh_grandma_kitchen_60fps.mp4');
const concatFile = path.join(outDir, 'concat.txt');
const expectedChunks = Number(arg('chunks', '0'));
const expectedFrames = Number(arg('total', String(analysis.totalFrames)));
const expectedDuration = Number(analysis.duration);
const fps = Number(arg('fps', String(analysis.fps)));

if (!existsSync(audio)) fail(`missing master audio: ${audio}`);
if (!existsSync(chunkDir)) fail(`missing chunk dir: ${chunkDir}`);

const files = readdirSync(chunkDir)
  .filter((f) => /^chunk_\d+\.mp4$/.test(f))
  .map((f) => ({name: f, index: Number(f.match(/^chunk_(\d+)\.mp4$/)[1])}))
  .sort((a, b) => a.index - b.index);

if (files.length === 0) fail(`no chunk_*.mp4 files in ${chunkDir}`);
if (expectedChunks > 0 && files.length !== expectedChunks) fail(`expected ${expectedChunks} chunks, found ${files.length}`);
for (let i = 0; i < files.length; i += 1) {
  if (files[i].index !== i + 1) fail(`missing chunk ${i + 1} (found indices: ${files.map((f) => f.index).join(',')})`);
}
for (const f of files) {
  const size = statSync(path.join(chunkDir, f.name)).size;
  if (size < 10_000) fail(`${f.name} is suspiciously small (${size} bytes)`);
}

mkdirSync(outDir, {recursive: true});
const concatBody = files
  .map((f) => `file '${path.join(chunkDir, f.name).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
  .join('\n');
writeFileSync(concatFile, `${concatBody}\n`, 'utf8');
console.log(`Concatenating ${files.length} chunks (lossless -c:v copy):\n${concatBody}`);

run('ffmpeg', [
  '-hide_banner',
  '-y',
  '-f', 'concat',
  '-safe', '0',
  '-i', concatFile,
  '-i', audio,
  '-map', '0:v:0',
  '-map', '1:a:0',
  '-c:v', 'copy',
  '-c:a', 'aac',
  '-b:a', '320k',
  '-ar', '48000',
  '-ac', '2',
  '-movflags', '+faststart',
  '-shortest',
  finalFile,
]);

// --- verify ---
const probe = spawnSync(
  'ffprobe',
  ['-v', 'error', '-count_packets', '-show_entries', 'format=duration,size,bit_rate:stream=index,codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,nb_frames,nb_read_packets,sample_rate,channels,pix_fmt', '-of', 'json', finalFile],
  {cwd: root, encoding: 'utf8'},
);
if (probe.status !== 0) fail(`ffprobe failed: ${probe.stderr}`);
const info = JSON.parse(probe.stdout);
const v = info.streams.find((s) => s.codec_type === 'video');
const a = info.streams.find((s) => s.codec_type === 'audio');
if (!v) fail('no video stream in final file');
if (!a) fail('no audio stream in final file');
const duration = Number(info.format.duration);
const nbFrames = Number(v.nb_frames ?? v.nb_read_packets ?? 0);
const rate = v.avg_frame_rate ?? v.r_frame_rate;

const problems = [];
if (v.codec_name !== 'h264') problems.push(`video codec ${v.codec_name} != h264`);
if (Number(v.width) !== 1920 || Number(v.height) !== 1080) problems.push(`resolution ${v.width}x${v.height} != 1920x1080`);
if (Math.abs(Number(v.r_frame_rate.split('/')[0]) / Number(v.r_frame_rate.split('/')[1]) - fps) > 0.001) problems.push(`frame rate ${v.r_frame_rate} != ${fps}`);
if (nbFrames && Math.abs(nbFrames - expectedFrames) > 1) problems.push(`frame count ${nbFrames} != expected ${expectedFrames}`);
if (Math.abs(duration - expectedDuration) > 0.35) problems.push(`duration ${duration.toFixed(3)}s != expected ${expectedDuration}s (±0.35s)`);
if (a.codec_name !== 'aac') problems.push(`audio codec ${a.codec_name} != aac`);
if (Number(a.sample_rate) !== 48000) problems.push(`audio sample rate ${a.sample_rate} != 48000`);
if (Number(a.channels) !== 2) problems.push(`audio channels ${a.channels} != 2`);

const mb = statSync(finalFile).size / 1048576;
console.log('\n=== ffprobe verification ===');
console.log(`file      : ${path.relative(root, finalFile)}`);
console.log(`video     : ${v.codec_name} ${v.width}x${v.height} ${v.pix_fmt ?? ''} @ ${rate} fps, ${nbFrames} frames`);
console.log(`audio     : ${a.codec_name} ${a.sample_rate} Hz ${a.channels}ch`);
console.log(`duration  : ${duration.toFixed(3)}s (expected ${expectedDuration}s)`);
console.log(`size      : ${mb.toFixed(2)} MiB (${info.format.size} bytes), bitrate ${Math.round(Number(info.format.bit_rate) / 1000)} kb/s`);

const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) {
  const body = [
    '### Final render verified',
    '',
    '| field | value |',
    '| --- | --- |',
    `| file | \`${path.basename(finalFile)}\` |`,
    `| video | ${v.codec_name} ${v.width}x${v.height} ${v.pix_fmt ?? ''} @ ${rate} fps |`,
    `| frames | ${nbFrames} (expected ${expectedFrames}) |`,
    `| duration | ${duration.toFixed(3)} s (source ${expectedDuration} s) |`,
    `| audio | ${a.codec_name} ${a.sample_rate} Hz ${a.channels}ch 320 kb/s |`,
    `| size | ${mb.toFixed(2)} MiB |`,
    `| chunks merged | ${files.length} |`,
    '',
  ].join('\n');
  writeFileSync(summary, body, {flag: 'a'});
}

if (problems.length) {
  console.error('\nVERIFY FAILED:');
  for (const p of problems) console.error(` - ${p}`);
  process.exit(1);
}
console.log('VERIFY OK');
