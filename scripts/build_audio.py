"""Deterministic procedural SFX + single master mix for LAKSHMI LABH.

Reads  public/audio/VO.wav          (24 kHz mono s16, 150 ms tail fade applied)
       data/timeline_map.json       (overlay + image + SFX triggers)
       data/audio_analysis.json     (duration metadata from analyze_audio.py)
Writes public/audio/sfx/*.wav       (48 kHz mono s16, 6 files):
         pop_pill, counter_tick, stamp_thud, emerald_chime, whoosh_soft, gold_bell
       build/master_mix_pre.wav     (48 kHz stereo float32, un-normalized)
       public/audio/master_mix.wav  (48 kHz stereo s16, -14.0 LUFS, TP <= -1.0 dBTP)
       data/audio_analysis.json     (merged: analysis + final master numbers)

SFX bus is calibrated so its active RMS sits -16 dB under the active VO RMS,
then the combined master is loudness-normalized with FFmpeg loudnorm to
-14.0 LUFS / -1.0 dBTP.
"""
from __future__ import annotations

import json
import math
import os
import re
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
FPS = 60
TARGET_LUFS = -14.0
TARGET_TP = -1.0
LOUDNORM_I = -14.12
LOUDNORM_TP = -1.25
LIMITER = 0.868  # -1.23 dBFS sample peak -> true peak stays <= -1.0 dBTP
SFX_BELOW_VO_DB = -16.0
TITLE = "LAKSHMI LABH - Grandma's 8 Kitchen & Ration Secrets -> Rs.72,000/Yr -> Rs.30.27L"


def find_ffmpeg() -> str:
    cand = os.environ.get("FFMPEG_BIN") or shutil.which("ffmpeg")
    if cand and Path(cand).exists():
        return cand
    fallback = Path.home() / ".hyperreal-3d" / "bin" / "ffmpeg.exe"
    if fallback.exists():
        return str(fallback)
    sys.exit("ffmpeg not found (PATH or FFMPEG_BIN)")


def ffprobe_bin(ffmpeg: str) -> str:
    env = os.environ.get("FFPROBE_BIN")
    if env and Path(env).exists():
        return env
    hit = shutil.which("ffprobe")
    if hit:
        return hit
    p = Path(ffmpeg)
    for name in ("ffprobe.exe", "ffprobe"):
        c = p.with_name(name)
        if c.exists():
            return str(c)
    return shutil.which("ffprobe") or "ffprobe"


def normalize(x: np.ndarray, peak: float = 0.9) -> np.ndarray:
    m = np.max(np.abs(x)) or 1.0
    return (x / m * peak).astype(np.float32)


def env_exp(n: int, tau: float, attack: float = 0.002) -> np.ndarray:
    t = np.arange(n) / SR
    return (1.0 - np.exp(-t / max(attack, 1e-5))) * np.exp(-t / tau)


def butter_bp(x: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    sos = butter(order, [lo, hi], btype="band", fs=SR, output="sos")
    return sosfilt(sos, x)


def butter_hp(x: np.ndarray, fc: float, order: int = 2) -> np.ndarray:
    sos = butter(order, fc, btype="high", fs=SR, output="sos")
    return sosfilt(sos, x)


def synth_sfx(rng: np.random.Generator) -> dict[str, np.ndarray]:
    sfx: dict[str, np.ndarray] = {}

    # 1. pop_pill - tiny bubble pop: fast downward chirp + soft click
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    f = 320.0 + 620.0 * np.exp(-t * 46.0)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.036, 0.0012)
    tone += 0.35 * np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR) * env_exp(n, 0.018, 0.0009)
    click = butter_hp(rng.standard_normal(n), 3600) * env_exp(n, 0.004, 0.0002) * 0.32
    sub = np.sin(2 * np.pi * 150.0 * t) * env_exp(n, 0.03, 0.002) * 0.3
    sfx["pop_pill"] = normalize(tone + click + sub, 0.88)

    # 2. counter_tick - bright tally tick, short enough for rapid roll ticks
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    tick = np.sin(2 * np.pi * 2350.0 * t) * env_exp(n, 0.006, 0.0003)
    tick += 0.55 * np.sin(2 * np.pi * 3850.0 * t + 0.4) * env_exp(n, 0.0035, 0.00025)
    tick += butter_hp(rng.standard_normal(n), 5200) * env_exp(n, 0.003, 0.00015) * 0.45
    sfx["counter_tick"] = normalize(tick, 0.82)

    # 3. stamp_thud - low thump + wooden knock + paper slap
    n = int(0.60 * SR)
    t = np.arange(n) / SR
    f = 52.0 + 78.0 * np.exp(-t * 34.0)
    thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.17, 0.0025)
    knock = butter_bp(rng.standard_normal(n), 160, 1200) * env_exp(n, 0.04, 0.0005) * 0.85
    slap = butter_bp(rng.standard_normal(n), 1800, 5200) * env_exp(n, 0.012, 0.0003) * 0.35
    body = np.sin(2 * np.pi * 140.0 * t) * env_exp(n, 0.07, 0.001) * 0.32
    sfx["stamp_thud"] = normalize(thump + knock + slap + body, 0.95)

    # 4. emerald_chime - warm rising 3-note bell (E5, A5, C#6) for approvals / ticks
    n = int(1.25 * SR)
    out = np.zeros(n)
    for onset, f0, amp in [(0.0, 659.25, 0.9), (0.085, 880.0, 0.75), (0.17, 1108.73, 0.65)]:
        k = int(onset * SR)
        m = n - k
        tt = np.arange(m) / SR
        note = np.zeros(m)
        for mult, a, tau in [(1.0, 1.0, 0.5), (2.0, 0.28, 0.28), (3.01, 0.12, 0.16), (4.2, 0.06, 0.1)]:
            note += a * np.sin(2 * np.pi * f0 * mult * tt + rng.uniform(0, 0.3)) * np.exp(-tt / tau)
        note *= 1.0 - np.exp(-tt / 0.0025)
        out[k:] += amp * note
    sfx["emerald_chime"] = normalize(out, 0.86)

    # 5. whoosh_soft - gentle filtered air sweep (image cuts / section moves)
    n = int(0.55 * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    env = np.sin(np.pi * np.clip(t / 0.55, 0, 1)) ** 2.0
    cutoff = 320.0 + 4200.0 * np.sin(np.pi * np.clip(t / 0.55, 0, 1)) ** 1.4
    alpha = 1.0 - np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty(n)
    acc = 0.0
    for i in range(n):
        acc += alpha[i] * (noise[i] - acc)
        y[i] = acc
    swirl = butter_bp(rng.standard_normal(n), 600, 2400) * env * 0.25
    sfx["whoosh_soft"] = normalize(y * env + swirl, 0.82)

    # 6. gold_bell - deeper full bell with shimmer (gold cards / big landings)
    n = int(1.9 * SR)
    t = np.arange(n) / SR
    bell = np.zeros(n)
    for f, amp, tau in [
        (523.25, 1.0, 0.95),
        (784.0, 0.5, 0.7),
        (1046.5, 0.42, 0.55),
        (1568.0, 0.26, 0.4),
        (2093.0, 0.16, 0.3),
        (2637.0, 0.1, 0.24),
    ]:
        bell += amp * np.sin(2 * np.pi * f * t + rng.uniform(0, 0.5)) * np.exp(-t / tau)
    bell *= 1.0 - np.exp(-t / 0.004)
    shimmer = np.sin(2 * np.pi * 4186.0 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 5.5 * t)) * env_exp(n, 0.4, 0.04) * 0.05
    sfx["gold_bell"] = normalize(bell + shimmer, 0.9)

    return sfx


def write_wav(path: Path, data: np.ndarray, sr: int = SR) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.clip(data, -1.0, 1.0)
    pcm = (pcm * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def counter_landing(pill_color: str) -> str:
    if pill_color == "gold":
        return "gold_bell"
    if pill_color == "emerald":
        return "emerald_chime"
    return "counter_tick"


def build_events(tmap: dict, duration: float) -> list[dict]:
    """SFX hit list driven strictly by data/timeline_map.json overlay triggers."""
    ev: list[dict] = []

    def add(t: float, name: str, gain: float = 0.8, pan: float = 0.0) -> None:
        if 0.0 <= t < duration - 0.02:
            ev.append({"t": round(t, 4), "name": name, "gain": round(gain, 3), "pan": round(pan, 3)})

    # soft air on every image boundary + opening
    images = tmap["images"]
    add(0.04, "whoosh_soft", 0.5, 0.0)
    for i, im in enumerate(images[:-1]):
        add(float(im["end"]), "whoosh_soft", 0.55, 0.18 if i % 2 else -0.18)

    step_srt = 36.0 / FPS
    for ov in tmap["overlays"]:
        t0 = float(ov["start"])
        t1 = float(ov["end"])
        typ = ov["type"]
        sfx = ov.get("sfx")
        if typ == "SequentialPillRow":
            pills = ov.get("pills", [])
            for i in range(len(pills)):
                pan = 0.0 if len(pills) == 1 else -0.25 + 0.5 * (i / (len(pills) - 1))
                add(t0 + 0.5 * i, "pop_pill", 0.85, pan)
        elif typ == "FlowStepRow":
            steps = ov.get("steps", [])
            if sfx:
                add(t0, sfx, 0.7, 0.0)
            for k in range(len(steps)):
                add(t0 + 0.03 + k * step_srt, "pop_pill", 0.8, -0.25 + 0.25 * k)
        elif typ == "ChecklistCard":
            if sfx:
                add(t0, sfx, 0.75, 0.0)
            for it in ov.get("items", []):
                add(float(it["at"]) + 0.02, "emerald_chime", 0.84, -0.08)
        elif typ == "RollingCounterCard":
            if sfx and sfx != "counter_tick":
                add(t0, sfx, 0.8, 0.0)
            vis_frames = (t1 - t0) * FPS
            roll = min(150.0, max(48.0, int(vis_frames * 0.45)))
            roll_start = t0 + 8.0 / FPS
            roll_sec = roll / FPS
            n_ticks = 14
            for i in range(n_ticks):
                frac = 0.96 * (i / (n_ticks - 1)) ** 2
                gain = 0.8 - 0.25 * (i / (n_ticks - 1))
                add(roll_start + roll_sec * frac, "counter_tick", gain, 0.22 * math.sin(i * 0.9))
            add(roll_start + roll_sec, counter_landing(str(ov.get("pillColor", ""))), 0.86, 0.0)
        else:
            if sfx:
                add(t0 + (0.01 if typ == "TiltedAlertStamp" else 0.02), sfx, 0.9 if typ == "TiltedAlertStamp" else 0.82, 0.0)

    ev.sort(key=lambda e: e["t"])
    return ev


def main() -> None:
    ffmpeg = find_ffmpeg()
    ffprobe = ffprobe_bin(ffmpeg)
    meta_path = ROOT / "data" / "audio_analysis.json"
    trim_meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    tmap = json.loads((ROOT / "data" / "timeline_map.json").read_text(encoding="utf-8"))

    sfx_dir = ROOT / "public" / "audio" / "sfx"
    sfx_dir.mkdir(parents=True, exist_ok=True)
    for old in sfx_dir.glob("*.wav"):
        old.unlink()
    rng = np.random.default_rng(20261231)
    sfx = synth_sfx(rng)
    for name, data in sfx.items():
        write_wav(sfx_dir / f"{name}.wav", data)
        print(f"sfx {name:16s} {len(data)/SR:5.2f}s peak {float(np.max(np.abs(data))):.2f}")

    sr_in, vo = wavfile.read(ROOT / "public" / "audio" / "VO.wav")
    vo = vo.astype(np.float64)
    if vo.ndim > 1:
        vo = vo.mean(axis=1)
    vo = vo / max(1.0, np.max(np.abs(vo))) * 0.88
    if sr_in != SR:
        g = math.gcd(SR, sr_in)
        vo = resample_poly(vo, SR // g, sr_in // g)
    n_total = len(vo)
    duration = n_total / SR
    total_frames = int(round(duration * FPS))
    print(f"VO sr_in={sr_in} samples48k={n_total} duration={duration:.3f}s frames@60={total_frames}")

    events = build_events(tmap, duration)
    unknown = sorted({e["name"] for e in events} - set(sfx))
    if unknown:
        sys.exit(f"unknown sfx in event list: {unknown}")

    sfx_bus = np.zeros((n_total, 2), dtype=np.float64)
    for e in events:
        sdata = sfx[e["name"]].astype(np.float64)
        g = e["gain"]
        pan = e["pan"]
        lg = math.cos((pan + 1.0) * math.pi / 4.0) * math.sqrt(2.0)
        rg = math.sin((pan + 1.0) * math.pi / 4.0) * math.sqrt(2.0)
        i0 = int(round(e["t"] * SR))
        i1 = min(n_total, i0 + len(sdata))
        if i0 >= n_total or i1 <= i0:
            continue
        seg = sdata[: i1 - i0] * g
        sfx_bus[i0:i1, 0] += seg * lg
        sfx_bus[i0:i1, 1] += seg * rg

    vo_active = vo[np.abs(vo) > 0.01]
    vo_rms = float(np.sqrt(np.mean(vo_active ** 2))) if len(vo_active) else 1.0
    bmono = sfx_bus.mean(axis=1)
    bpeak = float(np.max(np.abs(bmono))) if len(bmono) else 0.0
    sfx_active = bmono[np.abs(bmono) > 0.002 * max(bpeak, 1e-12)]
    sfx_rms = float(np.sqrt(np.mean(sfx_active ** 2))) if len(sfx_active) else 1.0
    target_sfx_rms = vo_rms * (10.0 ** (SFX_BELOW_VO_DB / 20.0))
    bus_gain = target_sfx_rms / max(sfx_rms, 1e-12)
    sfx_bus *= bus_gain
    print(
        f"sfx bus: events={len(events)} active_rms={sfx_rms:.5f} vo_active_rms={vo_rms:.5f} "
        f"bus_gain={20*math.log10(max(bus_gain, 1e-12)):+.1f} dB -> {target_sfx_rms:.5f} ({SFX_BELOW_VO_DB:+.0f} dB under VO)"
    )

    mix = np.zeros((n_total, 2), dtype=np.float64)
    for ch in range(2):
        mix[:, ch] += vo
    mix += sfx_bus
    print(f"pre-mix peak={float(np.max(np.abs(mix))):.3f} sfx_peak={float(np.max(np.abs(sfx_bus))):.3f}")

    pre = ROOT / "build" / "master_mix_pre.wav"
    pre.parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(pre, SR, mix.astype(np.float32))

    # pass 1: measure loudness
    p1 = subprocess.run(
        [ffmpeg, "-hide_banner", "-nostats", "-i", str(pre), "-af",
         f"loudnorm=I={LOUDNORM_I}:TP={LOUDNORM_TP}:LRA=11:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.S)
    if not m:
        print(p1.stderr[-2000:])
        sys.exit("loudnorm pass1 parse failed")
    meas = json.loads(m.group(0))
    print("loudnorm pass1:", {k: meas[k] for k in ("input_i", "input_tp", "input_lra", "input_thresh", "target_offset")})

    # pass 2: normalize + true-peak limit to -1.0 dBTP
    final_wav = ROOT / "public" / "audio" / "master_mix.wav"
    af = (
        f"loudnorm=I={LOUDNORM_I}:TP={LOUDNORM_TP}:LRA=11:linear=true:"
        f"measured_I={meas['input_i']}:measured_TP={meas['input_tp']}:measured_LRA={meas['input_lra']}:"
        f"measured_thresh={meas['input_thresh']}:offset={meas['target_offset']},"
        f"aresample={SR},alimiter=limit={LIMITER}:attack=4:release=60:level=disabled"
    )
    p2 = subprocess.run(
        [ffmpeg, "-hide_banner", "-nostats", "-y", "-i", str(pre), "-af", af, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(final_wav)],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    if p2.returncode != 0:
        print(p2.stderr[-3000:])
        sys.exit("loudnorm pass2 failed")

    # trim / pad to exact source length
    sr2, fin = wavfile.read(final_wav)
    assert sr2 == SR and fin.shape[1] == 2
    if len(fin) != n_total:
        print(f"trim/pad final from {len(fin)} to {n_total} samples")
        if len(fin) > n_total:
            fin = fin[:n_total]
        else:
            fin = np.vstack([fin, np.zeros((n_total - len(fin), 2), dtype=fin.dtype)])
        wavfile.write(final_wav, SR, fin)

    # verify integrated loudness + true peak
    p3 = subprocess.run(
        [ffmpeg, "-hide_banner", "-nostats", "-i", str(final_wav), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    tail = p3.stderr[p3.stderr.rfind("Summary:"):] if "Summary:" in p3.stderr else p3.stderr[-1500:]
    print(tail)
    mi = re.search(r"I:\s+(-?[\d.]+)\s+LUFS", tail)
    mtp = re.search(r"Peak:\s+(-?[\d.]+)\s+dBFS", tail)
    lufs = float(mi.group(1)) if mi else None
    tp = float(mtp.group(1)) if mtp else None

    probe = subprocess.run(
        [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(final_wav)],
        capture_output=True, text=True,
    )
    final_dur = float(probe.stdout.strip()) if probe.returncode == 0 and probe.stdout.strip() else duration

    final_fields = {
        "title": TITLE,
        "duration": round(final_dur, 4),
        "voDuration": round(duration, 4),
        "durationSamples": int(n_total),
        "sampleRate": SR,
        "channels": 2,
        "bitDepth": 16,
        "fps": FPS,
        "totalFrames": int(round(final_dur * FPS)),
        "lufs": lufs,
        "truePeakDb": tp,
        "sfxEvents": len(events),
        "sfxFx": sorted(sfx.keys()),
        "sfxUnderVoDb": SFX_BELOW_VO_DB,
        "voSource": "public/audio/VO.wav",
        "masterMix": "public/audio/master_mix.wav",
        "timelineMap": "data/timeline_map.json",
    }
    analysis = dict(trim_meta)
    analysis.update(final_fields)
    (ROOT / "audio_analysis.json").write_text(json.dumps(analysis, indent=1, ensure_ascii=False), encoding="utf-8")

    merged = dict(trim_meta)
    merged.update(final_fields)
    meta_path.parent.mkdir(parents=True, exist_ok=True)
    meta_path.write_text(json.dumps(merged, indent=1, ensure_ascii=False), encoding="utf-8")

    print(f"WROTE {final_wav} {final_wav.stat().st_size/1048576:.2f} MiB, duration={final_dur:.4f}s, lufs={lufs}, tp={tp}, events={len(events)}")
    for p in sorted(ROOT.rglob("*")):
        if p.is_file() and p.stat().st_size > 90 * 1024 * 1024 and "node_modules" not in p.parts:
            print("OVER 90 MiB:", p, p.stat().st_size)


if __name__ == "__main__":
    main()
