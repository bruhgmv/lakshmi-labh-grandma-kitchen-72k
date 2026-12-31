"""Build src/data/timeline.json from data/timeline_map.json + data/audio_analysis.json.

- All 62 full-bleed plates come from the deterministic timeline map.
- IMG_62 is extended to the exact duration of public/audio/master_mix.wav.
- All 11 chapter pills and every HUD overlay are converted from seconds to frames.
- No subtitle track is ever built: the film has zero on-screen subtitles.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FPS = 60

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def sec_to_frame(sec: float) -> int:
    return int(round(float(sec) * FPS))


def main() -> None:
    tmap = json.loads((ROOT / "data" / "timeline_map.json").read_text(encoding="utf-8"))
    analysis = json.loads((ROOT / "data" / "audio_analysis.json").read_text(encoding="utf-8"))
    audio = json.loads((ROOT / "audio_analysis.json").read_text(encoding="utf-8"))
    duration = float(audio.get("duration", analysis["duration"]))
    total_frames = int(round(duration * FPS))
    assert total_frames == int(audio["totalFrames"]), (total_frames, audio["totalFrames"])
    assert abs(FPS - int(analysis["fps"])) == 0

    # ---- images: strict seconds from the map, IMG_62 extended to exact master length ----
    images = []
    for i, im in enumerate(tmap["images"]):
        n = i + 1
        assert im["id"] == f"IMG_{n:02d}", im
        start = float(im["start"])
        end = float(im["end"])
        if i == len(tmap["images"]) - 1:
            end = duration
        images.append({
            "n": n,
            "id": im["id"],
            "file": f"images/IMG_{n:02d}.png",
            "motion": im["motion"],
            "startSec": round(start, 3),
            "endSec": round(end, 3),
            "startFrame": sec_to_frame(start),
            "endFrame": total_frames if i == len(tmap["images"]) - 1 else sec_to_frame(end),
        })
    images[0]["startFrame"] = 0
    images[-1]["endFrame"] = total_frames
    for a, b in zip(images, images[1:]):
        assert a["endFrame"] == b["startFrame"], (a["id"], b["id"])
        assert a["endFrame"] > a["startFrame"], a["id"]
    assert len(images) == 62

    # ---- chapters: 11 pills ----
    chapters = []
    for i, ch in enumerate(tmap["chapters"]):
        chapters.append({
            "id": ch["id"],
            "startSec": float(ch["start"]),
            "endSec": float(ch["end"]),
            "startFrame": sec_to_frame(ch["start"]),
            "endFrame": total_frames if i == len(tmap["chapters"]) - 1 else sec_to_frame(ch["end"]),
        })
    assert len(chapters) == 11
    chapters[-1]["endFrame"] = total_frames

    # ---- overlays: frames + nested item frame times ----
    overlays = []
    for ov in tmap["overlays"]:
        out = dict(ov)
        out["startFrame"] = sec_to_frame(ov["start"])
        out["endFrame"] = min(total_frames, sec_to_frame(ov["end"]))
        if ov["type"] == "ChecklistCard":
            out["items"] = [
                {**it, "atFrame": sec_to_frame(it["at"])} for it in ov["items"]
            ]
        overlays.append(out)

    timeline = {
        "brand": tmap["brand"],
        "duration": round(duration, 4),
        "fps": FPS,
        "totalFrames": total_frames,
        "chapters": chapters,
        "images": images,
        "overlays": overlays,
    }
    dest = ROOT / "src" / "data" / "timeline.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(timeline, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"timeline written: images={len(images)} chapters={len(chapters)} overlays={len(overlays)} duration={duration}s frames={total_frames}")
    print(f"  IMG_01  frames {images[0]['startFrame']}..{images[0]['endFrame']}  IMG_62 frames {images[-1]['startFrame']}..{images[-1]['endFrame']} (extended {images[-1]['endSec'] - 885.0:.3f}s past 885.0)")
    for ch in chapters:
        print(f"  {ch['id']:14s} {ch['startFrame']:6d}..{ch['endFrame']:6d}")


if __name__ == "__main__":
    main()
