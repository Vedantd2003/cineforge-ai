"""Export engine: real PDF, CSV, JSON, SRT/VTT, prompt pack, camera data, WAV, and MP4/WebM animatics via FFmpeg."""

import csv
import io
import json
import math
import shutil
import struct
import subprocess
import wave
import zipfile
from datetime import datetime
from pathlib import Path

from PIL import Image
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as pdfcanvas

from app.core.config import settings
from app.services.serializers import project_full

EXPORT_PRESETS = {
    "instagram_reel_9_16": {"label": "Instagram Reel 9:16", "resolution": "1080x1920"},
    "youtube_shorts_9_16": {"label": "YouTube Shorts 9:16", "resolution": "1080x1920"},
    "youtube_16_9": {"label": "YouTube 16:9", "resolution": "1920x1080"},
    "square_1_1": {"label": "Square 1:1", "resolution": "1080x1080"},
    "cinematic_239": {"label": "Cinematic Widescreen 2.39:1", "resolution": "1920x804"},
    "custom": {"label": "Custom", "resolution": "1280x720"},
}

FORMAT_EXT = {
    "mp4": "mp4", "webm": "webm", "pdf_storyboard": "pdf", "pdf_brief": "pdf", "csv_shotlist": "csv",
    "json_project": "json", "txt_prompts": "md", "srt": "srt", "vtt": "vtt", "json_camera": "json",
    "wav_audio": "wav", "png_frames": "zip", "reference_report": "md", "project_archive": "zip",
}


def _export_dir() -> Path:
    d = settings.storage_dir / "exports"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _local_path(url: str) -> Path | None:
    if not url or not url.startswith("/storage/"):
        return None
    p = settings.storage_dir / url[len("/storage/"):]
    return p if p.exists() else None


def _ts(t: float, sep: str) -> str:
    h = int(t // 3600)
    mnt = int((t % 3600) // 60)
    s = int(t % 60)
    ms = int(round((t - int(t)) * 1000))
    return f"{h:02d}:{mnt:02d}:{s:02d}{sep}{ms:03d}"


def _subtitle_beats(data: dict) -> list[dict]:
    return (data.get("script_plan") or {}).get("beats", [])


def export_srt(data: dict) -> str:
    out = []
    for i, b in enumerate(_subtitle_beats(data), 1):
        out.append(f"{i}\n{_ts(b['start_time'], ',')} --> {_ts(b['start_time'] + b['duration'], ',')}\n{b['sentence']}\n")
    return "\n".join(out)


def export_vtt(data: dict) -> str:
    out = ["WEBVTT\n"]
    for b in _subtitle_beats(data):
        out.append(f"{_ts(b['start_time'], '.')} --> {_ts(b['start_time'] + b['duration'], '.')}\n{b['sentence']}\n")
    return "\n".join(out)


def export_csv(data: dict) -> str:
    buf = io.StringIO()
    cols = ["shot_number", "scene_number", "title", "purpose", "start_time", "duration", "shot_size", "camera_angle",
            "lens", "camera_movement", "composition", "character_action", "lighting", "mood", "vfx", "sound",
            "transition", "approval_status"]
    w = csv.DictWriter(buf, fieldnames=cols, extrasaction="ignore")
    w.writeheader()
    for s in data["shots"]:
        w.writerow(s)
    return buf.getvalue()


def export_prompts(data: dict) -> str:
    lines = [f"# {data['name']} — Prompt Collection", "",
             f"> {'DEMO MODE output' if data['is_demo_output'] else 'AI-generated output'} · Generated {datetime.now():%Y-%m-%d %H:%M}", ""]
    for s in data["shots"]:
        lines.append(f"## Shot {s['shot_number']} — {s['title']} ({s['duration']}s)")
        for k, v in (s.get("prompts_json") or {}).items():
            lines.append(f"**{k.replace('_', ' ').title()}**\n\n```\n{v}\n```\n")
    return "\n".join(lines)


def export_camera(data: dict) -> str:
    return json.dumps({
        "project": data["name"],
        "virtual_scene": data.get("virtual_scene"),
        "shots": [{"shot_number": s["shot_number"], "lens": s["lens"], "movement": s["camera_movement"],
                   "camera": s.get("camera_3d_json")} for s in data["shots"]],
    }, indent=2)


def export_reference_report(data: dict) -> str:
    lines = [f"# Reference Analysis Report — {data['name']}", "",
             "> Camera, lens and movement values are **estimates** inferred from visual analysis.", ""]
    for r in data.get("reference_analyses", []):
        a = r["analysis"]
        lines.append(f"## {r['filename']} ({r['duration_seconds']}s)")
        lines.append(f"- Average shot length: {a.get('average_shot_length')}s · Cuts: {len(a.get('shots', []))}")
        lines.append(f"- Palette: {', '.join(a.get('palette', []))}")
        for sh in a.get("shots", []):
            lines.append(f"  - {sh['start']}s–{sh['end']}s · {sh['estimated_shot_size']} · {sh['estimated_movement']} · brightness {sh['brightness']}")
        lines.append("")
    if not data.get("reference_analyses"):
        lines.append("_No reference videos analyzed yet._")
    return "\n".join(lines)


def _draw_header(c, w, h, title: str, sub: str, demo: bool):
    c.setFillColor(colors.HexColor("#090B10"))
    c.rect(0, 0, w, h, fill=1, stroke=0)
    c.setFillColor(colors.HexColor("#8B5CF6"))
    c.rect(0, h - 4, w, 4, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 16)
    c.drawString(14 * mm, h - 14 * mm, title)
    c.setFont("Helvetica", 9)
    c.setFillColor(colors.HexColor("#94A3B8"))
    c.drawString(14 * mm, h - 19 * mm, sub)
    if demo:
        c.setFillColor(colors.HexColor("#F59E0B"))
        c.drawRightString(w - 14 * mm, h - 14 * mm, "DEMO MODE OUTPUT")


def _wrap(text: str, width_chars: int) -> list[str]:
    words, lines, cur = (text or "").split(), [], ""
    for wd in words:
        if len(cur) + len(wd) + 1 > width_chars:
            lines.append(cur)
            cur = wd
        else:
            cur = f"{cur} {wd}".strip()
    if cur:
        lines.append(cur)
    return lines


def export_storyboard_pdf(data: dict, path: Path) -> None:
    w, h = landscape(A4)
    c = pdfcanvas.Canvas(str(path), pagesize=(w, h))
    shots = data["shots"]
    per_page = 4
    for page in range(max(1, math.ceil(len(shots) / per_page))):
        _draw_header(c, w, h, f"{data['name']} — Storyboard", f"{data.get('tagline', '')} · Page {page + 1}", data["is_demo_output"])
        for i, s in enumerate(shots[page * per_page:(page + 1) * per_page]):
            col, row = i % 2, i // 2
            x = 14 * mm + col * (w / 2 - 7 * mm)
            y = h - 30 * mm - (row + 1) * 82 * mm + 4 * mm
            img_w, img_h = 72 * mm, 40.5 * mm
            c.setFillColor(colors.HexColor("#10131C"))
            c.roundRect(x - 2 * mm, y - 4 * mm, w / 2 - 12 * mm, 80 * mm, 3 * mm, fill=1, stroke=0)
            p = _local_path(s.get("thumbnail_url", ""))
            if p:
                c.drawImage(str(p), x, y + 34 * mm, img_w, img_h)
            c.setFillColor(colors.white)
            c.setFont("Helvetica-Bold", 10)
            c.drawString(x, y + 30 * mm, f"SHOT {s['shot_number']} · {s['title']}")
            c.setFont("Helvetica", 7.5)
            c.setFillColor(colors.HexColor("#CBD5E1"))
            meta = [
                f"{s['start_time']}s · {s['duration']}s · Scene {s['scene_number']} · {s['approval_status'].upper()}",
                f"{s['shot_size']} · {s['camera_angle']} · {s['lens']} · {s['camera_movement']}",
                f"Purpose: {s['purpose']}",
                f"Light: {s['lighting'][:80]}",
                f"VFX: {s['vfx'][:80]}",
                f"Sound: {s['sound'][:80]}",
                f"Transition: {s['transition']}",
            ]
            for j, line in enumerate(meta):
                c.drawString(x, y + 25 * mm - j * 4 * mm, line[:95])
            tx = x + img_w + 4 * mm
            c.setFillColor(colors.HexColor("#94A3B8"))
            for j, line in enumerate(_wrap(s["character_action"], 42)[:9]):
                c.drawString(tx, y + 70 * mm - j * 4 * mm, line)
        c.showPage()
    c.save()


def export_brief_pdf(data: dict, path: Path) -> None:
    w, h = A4
    c = pdfcanvas.Canvas(str(path), pagesize=A4)
    strategy = next((s for s in data["strategies"] if s.get("is_selected")), data["strategies"][0] if data["strategies"] else {})
    _draw_header(c, w, h, f"{data['name']} — Production Brief", data.get("tagline", ""), data["is_demo_output"])
    y = h - 30 * mm
    keys = ["creative_vision", "core_concept", "story_objective", "target_audience", "emotional_objective",
            "narrative_structure", "visual_storytelling_approach", "cinematic_language", "color_philosophy",
            "lighting_philosophy", "camera_philosophy", "animation_philosophy", "editing_philosophy",
            "sound_philosophy", "hook_strategy", "retention_strategy", "climax", "final_payoff"]
    for k in keys:
        if k not in strategy:
            continue
        lines = _wrap(str(strategy[k]), 105)
        if y - (len(lines) + 2) * 4.2 * mm < 15 * mm:
            c.showPage()
            _draw_header(c, w, h, f"{data['name']} — Production Brief (cont.)", "", data["is_demo_output"])
            y = h - 30 * mm
        c.setFillColor(colors.HexColor("#A78BFA"))
        c.setFont("Helvetica-Bold", 9)
        c.drawString(14 * mm, y, k.replace("_", " ").upper())
        y -= 4.6 * mm
        c.setFillColor(colors.HexColor("#E2E8F0"))
        c.setFont("Helvetica", 8.5)
        for line in lines:
            c.drawString(14 * mm, y, line)
            y -= 4.2 * mm
        y -= 2.5 * mm
    c.showPage()
    c.save()


def export_wav(data: dict, path: Path) -> None:
    """Render a temp-track audio guide: ambience bed + impact cues synthesized from the sound plan."""
    rate = 22050
    total = max(1.0, sum(s["duration"] for s in data["shots"]))
    n = int(total * rate)
    buf = [0.0] * n
    for i in range(n):
        t = i / rate
        buf[i] = 0.06 * math.sin(2 * math.pi * 55 * t) + 0.03 * math.sin(2 * math.pi * 82.4 * t)
    for cue in data.get("audio_cues", []):
        if cue["category"] not in ("impact", "sfx"):
            continue
        start = int(cue["start_time"] * rate)
        for k in range(int(0.6 * rate)):
            if start + k >= n:
                break
            env = math.exp(-k / (0.12 * rate))
            buf[start + k] += 0.5 * env * math.sin(2 * math.pi * (60 - 30 * k / rate) * k / rate)
    for s in data["shots"]:
        start = int(s["start_time"] * rate)
        for k in range(int(0.08 * rate)):
            if start + k < n:
                buf[start + k] += 0.15 * math.exp(-k / (0.02 * rate)) * math.sin(2 * math.pi * 880 * k / rate)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        wf.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32000)) for v in buf))


def export_frames_zip(data: dict, path: Path, fmt: str = "PNG") -> None:
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as zf:
        for s in data["shots"]:
            for key in ("start_frame_url", "thumbnail_url", "end_frame_url"):
                p = _local_path(s.get(key, ""))
                if p:
                    zf.write(p, f"shot_{s['shot_number']}_{key.replace('_url', '')}.png")


def export_video(data: dict, path: Path, fmt: str, resolution: str, fps: int, include_subtitles: bool) -> None:
    """Render a storyboard animatic with FFmpeg: per-shot stills with Ken-Burns motion, timed to shot durations."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("FFmpeg not found on PATH; install FFmpeg to export video.")
    try:
        W, H = (int(x) for x in resolution.lower().split("x"))
    except Exception:
        W, H = 1280, 720
    W, H = W - W % 2, H - H % 2
    work = path.parent / f"_work_{path.stem}"
    work.mkdir(exist_ok=True)
    segs = []
    try:
        for s in data["shots"]:
            src = _local_path(s.get("thumbnail_url", ""))
            if not src:
                continue
            frame = work / f"{s['shot_number']}.png"
            img = Image.open(src).convert("RGB")
            scale = max(W / img.width, H / img.height) * 1.15
            img = img.resize((int(img.width * scale), int(img.height * scale)), Image.LANCZOS)
            img.save(frame)
            frames = max(1, int(s["duration"] * fps))
            mv = s["camera_movement"].lower()
            zoom = "min(zoom+0.0012,1.2)" if any(k in mv for k in ("push", "dolly in", "zoom")) else \
                   "max(1.2-0.0012*on,1.0)" if any(k in mv for k in ("pull", "dolly out", "reveal")) else "1.1"
            xexpr = "iw/2-(iw/zoom/2)+on*1.2" if any(k in mv for k in ("track", "truck", "follow", "orbit", "arc", "pan")) else "iw/2-(iw/zoom/2)"
            seg = work / f"seg_{s['shot_number']}.mp4"
            vf = f"zoompan=z='{zoom}':x='{xexpr}':y='ih/2-(ih/zoom/2)':d={frames}:s={W}x{H}:fps={fps},format=yuv420p"
            subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-loop", "1", "-i", str(frame), "-vf", vf,
                            "-frames:v", str(frames), "-c:v", "libx264", "-pix_fmt", "yuv420p", str(seg)], check=True)
            segs.append(seg)
        if not segs:
            raise RuntimeError("No storyboard frames available to render.")
        listfile = work / "list.txt"
        listfile.write_text("".join(f"file '{p.as_posix()}'\n" for p in segs), encoding="utf-8")
        wav = work / "audio.wav"
        export_wav(data, wav)
        cmd = [ffmpeg, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(listfile), "-i", str(wav)]
        vf = []
        if include_subtitles and _subtitle_beats(data):
            srt = work / "subs.srt"
            srt.write_text(export_srt(data), encoding="utf-8")
            esc = srt.as_posix().replace(":", "\\:")
            vf = ["-vf", f"subtitles='{esc}'"]
        if fmt == "webm":
            cmd += vf + ["-c:v", "libvpx-vp9", "-b:v", "2M", "-c:a", "libopus", "-shortest", str(path)]
        else:
            cmd += vf + ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", str(path)]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 and vf:
            # Retry without burned-in subtitles if libass is unavailable
            cmd2 = [c for c in cmd if c not in vf]
            subprocess.run(cmd2, check=True)
        elif res.returncode != 0:
            raise RuntimeError(res.stderr[-400:])
    finally:
        shutil.rmtree(work, ignore_errors=True)


def run_export(project, fmt: str, preset: str, resolution: str, fps: int, include_subtitles: bool) -> tuple[str, Path]:
    data = project_full(project)
    ext = FORMAT_EXT.get(fmt)
    if not ext:
        raise ValueError(f"Unsupported export format: {fmt}")
    if preset in EXPORT_PRESETS and preset != "custom":
        resolution = EXPORT_PRESETS[preset]["resolution"]
    slug = "".join(ch if ch.isalnum() else "_" for ch in data["name"])[:40]
    filename = f"{slug}_{fmt}_{datetime.now():%Y%m%d_%H%M%S}.{ext}"
    path = _export_dir() / filename

    text_exports = {
        "csv_shotlist": export_csv, "json_project": lambda d: json.dumps(d, indent=2, default=str),
        "txt_prompts": export_prompts, "srt": export_srt, "vtt": export_vtt, "json_camera": export_camera,
        "reference_report": export_reference_report,
    }
    if fmt in text_exports:
        path.write_text(text_exports[fmt](data), encoding="utf-8")
    elif fmt == "pdf_storyboard":
        export_storyboard_pdf(data, path)
    elif fmt == "pdf_brief":
        export_brief_pdf(data, path)
    elif fmt == "wav_audio":
        export_wav(data, path)
    elif fmt == "png_frames":
        export_frames_zip(data, path)
    elif fmt in ("mp4", "webm"):
        export_video(data, path, fmt, resolution, fps, include_subtitles)
    elif fmt == "project_archive":
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("project.json", json.dumps(data, indent=2, default=str))
            zf.writestr("shotlist.csv", export_csv(data))
            zf.writestr("prompts.md", export_prompts(data))
            zf.writestr("subtitles.srt", export_srt(data))
            zf.writestr("camera.json", export_camera(data))
            for s in data["shots"]:
                p = _local_path(s.get("thumbnail_url", ""))
                if p:
                    zf.write(p, f"frames/shot_{s['shot_number']}.png")
    return filename, path
