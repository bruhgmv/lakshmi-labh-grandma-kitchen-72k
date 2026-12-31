"""Pure Python/FFmpeg audio inspection for LAKSHMI LABH (no speech models).

Reads  public/audio/VO.wav  (24 kHz mono s16)
Measures the exact duration with the stdlib `wave` module, applies only a gentle
150 ms raised-cosine tail fade-out (spoken audio is never trimmed), and writes
data/audio_analysis.json with the clean duration + frame count at 60 fps.

Usage: python scripts/analyze_audio.py
"""
from __future__ import annotations

import json
import math
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
VO = ROOT / "public" / "audio" / "VO.wav"
META = ROOT / "data" / "audio_analysis.json"
FPS = 60
FADE_OUT_MS = 150.0
TITLE = "LAKSHMI LABH - Grandma's 8 Kitchen & Ration Secrets -> Rs.72,000/Yr -> Rs.30.27L"


def read_wav(path: Path):
    with wave.open(str(path), "rb") as w:
        sr = w.getframerate()
        ch = w.getnchannels()
        sw = w.getsampwidth()
        nf = w.getnframes()
        raw = w.readframes(nf)
    if sw != 2:
        sys.exit(f"{path.name}: expected 16-bit PCM, got {sw * 8}-bit")
    pcm = np.frombuffer(raw, dtype="<i2").astype(np.float64) / 32768.0
    if ch > 1:
        pcm = pcm.reshape(-1, ch).mean(axis=1)
    return sr, ch, pcm


def write_wav_mono16(path: Path, pcm: np.ndarray, sr: int) -> None:
    data = (np.clip(pcm, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(data.tobytes())


def rms_db(x: np.ndarray) -> float:
    if len(x) == 0:
        return -120.0
    return 20.0 * math.log10(max(1e-9, float(np.sqrt(np.mean(x ** 2)))))


def main() -> None:
    if not VO.exists():
        sys.exit(f"missing {VO}")
    sr, ch, pcm = read_wav(VO)
    n = len(pcm)
    raw_dur = n / sr

    tail250 = rms_db(pcm[-int(0.25 * sr):])
    fade_n = int(round(FADE_OUT_MS / 1000.0 * sr))
    if tail250 > -55.0 and fade_n > 0:
        ramp = 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, fade_n)))
        pcm[-fade_n:] *= ramp
        applied = True
    else:
        applied = False
    write_wav_mono16(VO, pcm, sr)

    sr2, _, pcm2 = read_wav(VO)
    assert sr2 == sr and len(pcm2) == n
    dur = len(pcm2) / sr2
    tail_after = rms_db(pcm2[-int(0.25 * sr2):])

    meta = {
        "title": TITLE,
        "source": "public/audio/VO.wav",
        "sampleRate": sr,
        "channels": 1,
        "rawDuration": round(raw_dur, 4),
        "duration": round(dur, 4),
        "trimmed": False,
        "fadeOutMs": FADE_OUT_MS,
        "fadeApplied": applied,
        "tail250msRmsDbBefore": round(tail250, 2),
        "tail250msRmsDbAfter": round(tail_after, 2),
        "peak": round(float(np.max(np.abs(pcm2))), 4),
        "rmsDb": round(rms_db(pcm2), 2),
        "fps": FPS,
        "totalFrames": int(round(dur * FPS)),
    }
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg:
        p = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(VO)],
            capture_output=True, text=True,
        )
        try:
            meta["ffprobeDuration"] = round(float(p.stdout.strip()), 4)
        except ValueError:
            pass
    META.parent.mkdir(parents=True, exist_ok=True)
    META.write_text(json.dumps(meta, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"VO: {dur:.4f}s ({int(dur // 60)}:{dur % 60:06.3f}) @ {sr} Hz mono, {meta['totalFrames']} frames @ {FPS} fps")
    print(f"    tail 250 ms RMS {tail250:.2f} -> {tail_after:.2f} dBFS, fade {FADE_OUT_MS:.0f} ms applied={applied}")


if __name__ == "__main__":
    main()
