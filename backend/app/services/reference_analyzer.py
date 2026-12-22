"""Local reference video analysis using FFmpeg/FFprobe: shot boundaries, rhythm, brightness, palette (estimates)."""

import json
import re
import shutil
import subprocess
from pathlib import Path

from PIL import Image


def _probe_duration(path: Path) -> float:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return 0.0
    res = subprocess.run([ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
                         capture_output=True, text=True)
    try:
        return round(float(json.loads(res.stdout)["format"]["duration"]), 2)
    except Exception:
        return 0.0


def _detect_cuts(path: Path, threshold: float = 0.32) -> list[float]:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        return []
    res = subprocess.run([ffmpeg, "-hide_banner", "-i", str(path), "-vf", f"select='gt(scene,{threshold})',showinfo",
                          "-f", "null", "-"], capture_output=True, text=True, timeout=600)
    return [round(float(x), 2) for x in re.findall(r"pts_time:([0-9.]+)", res.stderr)]


def _frame_at(path: Path, t: float, out: Path) -> bool:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        return False
    subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-ss", str(t), "-i", str(path), "-frames:v", "1",
                    "-vf", "scale=320:-2", str(out)], capture_output=True)
    return out.exists()


def _palette(img: Image.Image, n: int = 5) -> list[str]:
    small = img.convert("RGB").resize((64, 36)).quantize(colors=n)
    pal = small.getpalette()[: n * 3]
    return [f"#{pal[i]:02X}{pal[i+1]:02X}{pal[i+2]:02X}" for i in range(0, len(pal), 3)]


def analyze_reference_video(path: Path, frames_dir: Path, public_prefix: str, max_shots: int = 40) -> dict:
    duration = _probe_duration(path)
    cuts = [c for c in _detect_cuts(path) if 0.2 < c < duration - 0.2] if duration else []
    bounds = [0.0] + cuts[: max_shots - 1] + [duration or 1.0]
    shots = []
    all_colors: list[str] = []
    prev_brightness = None
    for i in range(len(bounds) - 1):
        start, end = bounds[i], bounds[i + 1]
        dur = round(end - start, 2)
        mid = start + dur / 2
        frame_file = frames_dir / f"ref_{path.stem}_{i:02d}.png"
        brightness, pal, thumb = 0, [], ""
        if _frame_at(path, mid, frame_file):
            img = Image.open(frame_file)
            gray = img.convert("L")
            brightness = round(sum(gray.getdata()) / (gray.width * gray.height) / 2.55)
            pal = _palette(img)
            all_colors += pal[:2]
            thumb = f"{public_prefix}/{frame_file.name}"
        size = "Close-up / insert (est.)" if dur < 1.2 else "Medium (est.)" if dur < 3 else "Wide / establishing (est.)"
        move = "Fast cut / whip energy (est.)" if dur < 0.8 else "Motivated push or track (est.)" if dur < 3.5 else "Slow drift / locked-off (est.)"
        transition = "Hard cut"
        if prev_brightness is not None and abs(brightness - prev_brightness) > 35:
            transition = "Exposure shift / flash or dip (est.)"
        prev_brightness = brightness
        shots.append({
            "index": i, "start": round(start, 2), "end": round(end, 2), "duration": dur, "thumbnail_url": thumb,
            "brightness": brightness, "palette": pal, "estimated_shot_size": size, "estimated_movement": move,
            "estimated_lens": "Wide 18–24mm (est.)" if "Wide" in size else "Portrait 50–85mm (est.)",
            "transition_in": transition,
            "lighting": "High-key" if brightness > 62 else "Low-key / moody" if brightness < 30 else "Balanced naturalistic",
        })
    avg = round(sum(s["duration"] for s in shots) / max(1, len(shots)), 2)
    pace = "Rapid (social-first)" if avg < 1.5 else "Dynamic cinematic" if avg < 3.5 else "Contemplative / long-take"
    return {
        "disclaimer": "Camera, lens, and movement values are estimates inferred from frame analysis — not measured metadata.",
        "duration": duration,
        "shot_count": len(shots),
        "average_shot_length": avg,
        "editing_rhythm": pace,
        "palette": list(dict.fromkeys(all_colors))[:8],
        "shots": shots,
    }
