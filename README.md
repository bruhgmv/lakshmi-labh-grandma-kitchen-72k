# LAKSHMI LABH — Grandma's 8 Kitchen & Ration Secrets → ₹72,000/Yr → ₹30.27L

Full-bleed 1920×1080 @ 60 fps Remotion (React + TypeScript) documentary film with the
`Lakshmi Labh` HUD: photorealistic Ken Burns plates, a compact 11-pill frosted chapter rail,
dark frosted HUD cards, tilted red stamps, rolling counters, flow arrows and checklists.
Zero cartoons. Zero burned-in subtitles. Zero Whisper.

## Timeline (single source of truth)

Everything — all 62 full-bleed plates (`IMG_01`..`IMG_62`), all 11 chapter pills, all 40 HUD
overlays and all 309 SFX triggers — is driven by `data/timeline_map.json`.

- `VO.wav` duration: **893.470 s** (14:53.470) → **53,608 frames** @ 60 fps
- `IMG_62` is extended from 885.0 s to the exact end of `master_mix.wav`
- 11 chapters: `HOOK · #1 BULK · #2 FRIDGE · #3 APPS · #4 GAS · #5 LIST · #6 HOME · #7 SEASON · #8 PANTRY · ₹72K→₹30L · SHARE`
- Zero subtitles in the timeline or in the bundle

## Audio (pure Python + FFmpeg, no speech models)

```
python scripts/analyze_audio.py   # wave/ffprobe duration, 150 ms tail fade -> data/audio_analysis.json
python scripts/build_audio.py     # 6 procedural SFX, mix -16 dB under VO, loudnorm -14 LUFS / -1 dBTP
python scripts/build_meta.py      # timeline_map.json + audio_analysis.json -> src/data/timeline.json
```

`public/audio/master_mix.wav` (48 kHz stereo s16, 163.6 MiB) is the single `<Audio>` track.
It is **not committed** (over GitHub's 100 MiB file limit) — the merge job rebuilds it from the
committed `public/audio/VO.wav` + `data/timeline_map.json` before muxing.

SFX WAVs (48 kHz mono s16) live in `public/audio/sfx/`: `pop_pill`, `counter_tick`, `stamp_thud`,
`emerald_chime`, `whoosh_soft`, `gold_bell`.

## HUD components (`src/components/`)

| Component | Role |
| --- | --- |
| `FullBleedStage` | 62 plates, `object-fit: cover`, per-image `motion` (zoomIn/zoomOut/panLeft/panRight), 0.35 s cross-dissolve |
| `TopChapterNav` | 11 compact pills centered at y=24 (`fontSize: 13`, `padding: 6px 12px`, `gap: 6`) + top-right `LL \| LAKSHMI LABH` |
| `SideInfoCard` | Dark frosted side card, gold left bar |
| `TiltedAlertStamp` | -3° crimson stamp slam with impact shake |
| `RollingCounterCard` | `from → to` tabular-nums counter with landing pill (emerald / gold) |
| `SequentialPillRow` | Staggered 0.5 s pop-in pills |
| `FlowStepRow` | Three-box A → B → C flow with per-step lighting |
| `ChecklistCard` | Live-ticking checklist rows |
| `EmeraldCard` | Emerald approval card |
| `GoldRuleCard` | Warm-gold statement card |

Fonts are bundled in `public/fonts/` (Inter, Inter Display, Noto Sans Telugu). No network fonts.

## Local commands

```
npm install
npm run typecheck
npm run verify                                   # project integrity gate
node scripts/render-stills.mjs                   # still_58s.png, still_400s.png, still_808s.png
node scripts/render-stills.mjs --qa              # + half-res QA stills in build/qa/
npm run render                                   # full local 1080p60 video-only render
```

## Cloud render — 12 parallel chunks

`.github/workflows/render_chunks.yml` (`workflow_dispatch` only):

> Chunk transfer uses **GitHub Release assets** on a per-run staging prerelease (`chunks-run-<run_number>`),
> not Actions artifacts. Actions artifact storage on the Free plan is a 500 MB account-wide quota that fills
> instantly with twelve ~100 MB 1080p60 chunks; release assets do not count against it. The final film is
> published as a normal GitHub Release asset, and the Actions-artifact upload is kept as a non-blocking extra.

1. **plan** — `scripts/ci/plan-chunks.mjs` splits `audio_analysis.json` totalFrames into 12 contiguous ranges
   and creates the staging prerelease `chunks-run-<run_number>`.
2. **render_chunk × 12** (`max-parallel: 12`, `ubuntu-latest`) — each renders its frame range with:
   `--muted --codec=h264 --crf=15 --x264-preset=medium --pixel-format=yuv420p --gl=swiftshader --chromium-flags='{"no-sandbox": true, "disable-dev-shm-usage": true}'`, then uploads `chunk_N.mp4` to the staging release with 5 retries.
   (Remotion CLI 4.0.551 only accepts `--chromium-flags` JSON; there is no `--chromium-options` flag, so the same two Chromium switches are passed as JSON.)
3. **merge** — downloads `chunk_*.mp4` from the staging release, rebuilds `master_mix.wav`, runs `scripts/ci/merge-chunks.mjs`:
   `ffmpeg -f concat -safe 0 -i concat.txt -i master_mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -ar 48000 -ac 2 -movflags +faststart -shortest`,
   verifies with `ffprobe` (h264 1920×1080 60 fps, frame count, duration, aac 48 kHz stereo), uploads
   `final_lakshmi_labh_grandma_kitchen_60fps.mp4` as Actions Artifact and GitHub Release asset (`render-<run>-crf15`).

```
gh workflow run render_chunks.yml --repo <owner>/lakshmi-labh-grandma-kitchen-72k \
  -f chunks=12 -f fps=60 -f crf=15
```
