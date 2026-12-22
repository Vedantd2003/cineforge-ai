"""Visual bible, styles, assets/uploads, reference analysis, timeline, audio, and export routes."""

import time
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_owned_project
from app.core.config import settings
from app.core.database import get_db
from app.core.security import safe_filename, validate_upload_extension
from app.knowledge.style_library import BUILTIN_VISUAL_STYLES
from app.models import db_models as m
from app.schemas import production as sch
from app.services import project_service as ps
from app.services.export_service import EXPORT_PRESETS, run_export
from app.services.reference_analyzer import analyze_reference_video
from app.services.serializers import project_full

router = APIRouter(prefix="/api", tags=["studio"])

ASSET_TYPES = {
    "image": {".png", ".jpg", ".jpeg", ".webp", ".gif"}, "video": {".mp4", ".mov", ".webm", ".mkv"},
    "audio": {".mp3", ".wav", ".m4a", ".ogg"}, "subtitle": {".srt", ".vtt"}, "document": {".pdf", ".txt", ".json"},
    "lut": {".cube"},
}


def _asset_type(name: str) -> str:
    ext = Path(name).suffix.lower()
    return next((k for k, v in ASSET_TYPES.items() if ext in v), "document")


async def _save_upload(file: UploadFile, project_id: str) -> tuple[Path, str, int]:
    if not validate_upload_extension(file.filename or ""):
        raise HTTPException(415, f"File type not allowed: {file.filename}")
    folder = settings.storage_dir / "uploads" / project_id
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex[:8]}_{safe_filename(file.filename or 'upload.bin')}"
    dest = (folder / name).resolve()
    if not str(dest).startswith(str(folder.resolve())):
        raise HTTPException(400, "Unsafe file path")
    limit = settings.max_upload_mb * 1024 * 1024
    size = 0
    with dest.open("wb") as out:
        while chunk := await file.read(1024 * 1024):
            size += len(chunk)
            if size > limit:
                out.close()
                dest.unlink(missing_ok=True)
                raise HTTPException(413, f"File exceeds {settings.max_upload_mb} MB limit")
            out.write(chunk)
    return dest, f"/storage/uploads/{project_id}/{name}", size


# ---------------- Visual Bible ----------------

@router.post("/projects/{project_id}/visual-bible")
def add_bible(project_id: str, req: sch.VisualBibleCreateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    db.add(m.VisualBibleAsset(project_id=p.id, **req.model_dump()))
    ps.log_history(db, p.id, f"Visual Bible {req.category} added", req.name, actor=user.name)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.patch("/visual-bible/{asset_id}")
def edit_bible(asset_id: str, req: sch.VisualBibleCreateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    a = db.get(m.VisualBibleAsset, asset_id)
    if not a:
        raise HTTPException(404, "Asset not found")
    p = get_owned_project(a.project_id, db, user)
    for k, v in req.model_dump().items():
        setattr(a, k, v)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.delete("/visual-bible/{asset_id}")
def delete_bible(asset_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    a = db.get(m.VisualBibleAsset, asset_id)
    if not a:
        raise HTTPException(404, "Asset not found")
    p = get_owned_project(a.project_id, db, user)
    db.delete(a)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.get("/projects/{project_id}/continuity")
def continuity_check(project_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    """Continuity warnings across adjacent shots: lighting, screen direction, time of day, axis jumps."""
    p = get_owned_project(project_id, db, user)
    warnings = []
    shots = sorted(p.shots, key=lambda s: s.order_index)
    for a, b in zip(shots, shots[1:]):
        warm = lambda t: any(k in t.lower() for k in ("golden", "warm", "firelight", "candle"))
        cool = lambda t: any(k in t.lower() for k in ("moon", "blue", "cyan", "cold"))
        if (warm(a.lighting) and cool(b.lighting) and "neon" not in b.lighting.lower()) or (cool(a.lighting) and warm(b.lighting) and "dusk" not in a.lighting.lower()):
            warnings.append({"shots": [a.shot_number, b.shot_number], "type": "Lighting continuity",
                             "message": f"Color temperature jumps between shot {a.shot_number} and {b.shot_number}. Motivate the change or align key light."})
        if "orbit" in a.camera_movement.lower() and "180" in a.camera_movement and "match" not in a.transition.lower():
            warnings.append({"shots": [a.shot_number, b.shot_number], "type": "Camera axis",
                             "message": f"Shot {a.shot_number} crosses the 180° line; shot {b.shot_number} should acknowledge the new axis or use a match cut."})
        for w in ("night", "day", "dawn", "noon"):
            if w in a.description.lower() and w not in b.description.lower() and any(x in b.description.lower() for x in ("night", "day", "dawn", "noon")):
                warnings.append({"shots": [a.shot_number, b.shot_number], "type": "Time of day",
                                 "message": f"Time-of-day changes between shot {a.shot_number} and {b.shot_number}."})
                break
    chars = [x for x in p.visual_bible_assets if x.category == "character"]
    for s in shots:
        if chars and not any(c.name.split("—")[0].strip().lower() in (s.character_action + s.description).lower() for c in chars) and "product" not in s.description.lower():
            warnings.append({"shots": [s.shot_number], "type": "Character reference",
                             "message": f"Shot {s.shot_number} does not reference any Visual Bible character; identity may drift in generation."})
    return {"warnings": warnings, "checked_shots": len(shots)}


# ---------------- Styles ----------------

@router.get("/styles")
def list_styles(db: Session = Depends(get_db)):
    custom = db.query(m.VisualStylePreset).filter_by(is_builtin=False).all()
    return [{"id": s["slug"], "slug": s["slug"], "name": s["name"], "category": s["category"], "is_builtin": True, "config": s["config"]}
            for s in BUILTIN_VISUAL_STYLES] + \
           [{"id": c.id, "slug": c.slug, "name": c.name, "category": c.category, "is_builtin": False, "config": c.config_json} for c in custom]


@router.post("/styles")
def create_style(req: sch.VisualStyleCreateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    slug = f"custom-{uuid.uuid4().hex[:8]}"
    s = m.VisualStylePreset(slug=slug, name=req.name, category=req.category, is_builtin=False, config_json=req.config_json)
    db.add(s)
    db.commit()
    return {"id": s.id, "slug": s.slug, "name": s.name, "category": s.category, "is_builtin": False, "config": s.config_json}


@router.post("/styles/blend")
def blend_styles(body: dict, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    """Blend two styles: weighted palette mix + combined descriptive attributes."""
    all_styles = {s["slug"]: s for s in list_styles(db)}
    a, b = all_styles.get(body.get("a")), all_styles.get(body.get("b"))
    if not a or not b:
        raise HTTPException(404, "Style not found")
    w = float(body.get("weight", 0.5))
    ca, cb = a["config"], b["config"]
    pal = (ca["color_palette"][: max(1, round(len(ca["color_palette"]) * (1 - w)))] +
           cb["color_palette"][: max(1, round(len(cb["color_palette"]) * w))])
    cfg = {k: (f"{ca.get(k, '')} + {cb.get(k, '')}" if isinstance(ca.get(k), str) else ca.get(k)) for k in ca}
    cfg["color_palette"] = pal
    cfg["example_prompts"] = [f"{ca['example_prompts'][0]}, blended with {cb['example_prompts'][0]}"]
    req = sch.VisualStyleCreateRequest(name=body.get("name") or f"{a['name']} × {b['name']}", category="Blended", config_json=cfg)
    return create_style(req, db, user)


@router.delete("/styles/{style_id}")
def delete_style(style_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    s = db.get(m.VisualStylePreset, style_id)
    if not s or s.is_builtin:
        raise HTTPException(404, "Custom style not found")
    db.delete(s)
    db.commit()
    return {"deleted": True}


# ---------------- Assets / Uploads ----------------

@router.post("/projects/{project_id}/assets")
async def upload_asset(project_id: str, file: UploadFile = File(...), role: str = Form("general"),
                       db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    dest, url, size = await _save_upload(file, p.id)
    a = m.MediaAsset(project_id=p.id, asset_type=_asset_type(dest.name), filename=file.filename or dest.name,
                     storage_path=str(dest), public_url=url, size_bytes=size, metadata_json={"role": role, "local_only": True})
    db.add(a)
    if a.asset_type == "subtitle" or (a.asset_type == "document" and dest.suffix == ".txt" and role == "script"):
        text = dest.read_text(encoding="utf-8", errors="ignore")
        if dest.suffix in (".srt", ".vtt"):
            text = " ".join(l for l in text.splitlines() if l.strip() and "-->" not in l and not l.strip().isdigit() and l.strip() != "WEBVTT")
        p.script_text = text
    ps.log_history(db, p.id, "Asset uploaded", f"{a.filename} ({role})", actor=user.name)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/shots/{shot_id}/replace-image")
async def replace_shot_image(shot_id: str, file: UploadFile = File(...), db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    s = db.get(m.Shot, shot_id)
    if not s:
        raise HTTPException(404, "Shot not found")
    p = get_owned_project(s.project_id, db, user)
    if _asset_type(file.filename or "") != "image":
        raise HTTPException(415, "Upload an image file")
    _dest, url, _size = await _save_upload(file, p.id)
    s.thumbnail_url = url
    s.version += 1
    db.flush()
    ps.save_shot_version(db, s, "Replacement image uploaded")
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.delete("/assets/{asset_id}")
def delete_asset(asset_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    a = db.get(m.MediaAsset, asset_id)
    if not a:
        raise HTTPException(404, "Asset not found")
    p = get_owned_project(a.project_id, db, user)
    Path(a.storage_path).unlink(missing_ok=True)
    db.delete(a)
    db.commit()
    db.refresh(p)
    return project_full(p)


# ---------------- Reference Video Analysis ----------------

@router.post("/projects/{project_id}/reference/analyze")
async def analyze_reference(project_id: str, file: UploadFile = File(...), db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    if _asset_type(file.filename or "") != "video":
        raise HTTPException(415, "Upload a video file (mp4, mov, webm, mkv)")
    dest, url, size = await _save_upload(file, p.id)
    db.add(m.MediaAsset(project_id=p.id, asset_type="video", filename=file.filename or dest.name, storage_path=str(dest),
                        public_url=url, size_bytes=size, metadata_json={"role": "reference", "local_only": True}))
    frames_dir = settings.storage_dir / "frames"
    analysis = analyze_reference_video(dest, frames_dir, "/storage/frames")
    analysis["video_url"] = url
    db.add(m.ReferenceAnalysis(project_id=p.id, filename=file.filename or dest.name, duration_seconds=analysis["duration"], analysis_json=analysis))
    db.add(m.GenerationJob(project_id=p.id, job_type="reference_analysis", provider="local_ffmpeg", status="completed", progress=100,
                           is_demo=False, logs_json=[{"t": time.time(), "msg": f"Detected {analysis['shot_count']} shots locally (no external upload)"}]))
    ps.log_history(db, p.id, "Reference video analyzed locally", f"{analysis['shot_count']} shots")
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/projects/{project_id}/reference/apply")
def apply_reference(project_id: str, req: sch.ReferenceApplyRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    """Apply selected techniques from a reference shot to project shots (original plan, not a frame copy)."""
    p = get_owned_project(project_id, db, user)
    r = db.get(m.ReferenceAnalysis, req.analysis_id)
    if not r or r.project_id != p.id:
        raise HTTPException(404, "Analysis not found")
    ref_shots = r.analysis_json.get("shots", [])
    if not ref_shots:
        raise HTTPException(400, "No shots in analysis")
    ref = ref_shots[min(req.shot_index, len(ref_shots) - 1)]
    targets = [s for s in p.shots if not s.is_locked]
    applied = []
    for s in targets:
        if "camera_movement" in req.techniques:
            s.camera_movement = ref["estimated_movement"].replace(" (est.)", "") + " (from reference)"
        if "lighting" in req.techniques:
            s.lighting = f"{ref['lighting']} lighting adapted from reference"
        if "color_palette" in req.techniques and ref.get("palette"):
            s.color_palette = ref["palette"][:4]
        if "transition" in req.techniques:
            s.transition = ref["transition_in"].replace(" (est.)", "")
        if "animation_rhythm" in req.techniques or "editing" in req.techniques:
            s.duration = round(max(0.8, (s.duration + r.analysis_json.get("average_shot_length", s.duration)) / 2), 1)
        if "composition" in req.techniques:
            s.composition = "Layered composition (reference-inspired)" if "Wide" in ref["estimated_shot_size"] else "Center framing (reference-inspired)"
        s.version += 1
        applied.append(s.shot_number)
    db.flush()
    db.refresh(p)
    ps.recompute_timing(p)
    ps.rebuild_timeline(db, p)
    ps.log_history(db, p.id, "Reference techniques applied", f"{', '.join(req.techniques)} → shots {', '.join(applied)}")
    db.commit()
    db.refresh(p)
    return project_full(p)


# ---------------- Timeline & Audio ----------------

def _clip_project(clip_id: str, db: Session, user: m.User) -> tuple[m.TimelineClip, m.Project]:
    c = db.get(m.TimelineClip, clip_id)
    if not c:
        raise HTTPException(404, "Clip not found")
    return c, get_owned_project(c.track.project_id, db, user)


@router.post("/timeline/clips")
def add_clip(req: sch.TimelineClipCreateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    t = db.get(m.TimelineTrack, req.track_id)
    if not t:
        raise HTTPException(404, "Track not found")
    p = get_owned_project(t.project_id, db, user)
    db.add(m.TimelineClip(track_id=t.id, label=req.label, clip_type=req.clip_type, start_time=req.start_time,
                          duration=req.duration, trim_out=req.duration, color=req.color, properties_json=req.properties_json))
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.patch("/timeline/clips/{clip_id}")
def update_clip(clip_id: str, req: sch.TimelineClipUpdateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    c, p = _clip_project(clip_id, db, user)
    if c.track.locked:
        raise HTTPException(423, "Track is locked")
    for k, v in req.model_dump(exclude_none=True).items():
        if k == "properties_json":
            v = {**(c.properties_json or {}), **v}
        setattr(c, k, v)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/timeline/clips/{clip_id}/split")
def split_clip(clip_id: str, body: dict, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    c, p = _clip_project(clip_id, db, user)
    at = float(body.get("at", c.start_time + c.duration / 2))
    if not (c.start_time < at < c.start_time + c.duration):
        raise HTTPException(400, "Split point outside clip")
    first = at - c.start_time
    second = c.duration - first
    db.add(m.TimelineClip(track_id=c.track_id, shot_id=c.shot_id, label=f"{c.label} (B)", clip_type=c.clip_type, start_time=at,
                          duration=second, trim_in=c.trim_in + first, trim_out=c.trim_out, speed=c.speed,
                          transition_out=c.transition_out, properties_json=dict(c.properties_json or {}), color=c.color))
    c.duration = first
    c.trim_out = c.trim_in + first
    c.transition_out = "Hard cut"
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/timeline/clips/{clip_id}/duplicate")
def duplicate_clip(clip_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    c, p = _clip_project(clip_id, db, user)
    end = max((x.start_time + x.duration for x in c.track.clips), default=0)
    db.add(m.TimelineClip(track_id=c.track_id, shot_id=c.shot_id, label=f"{c.label} (Copy)", clip_type=c.clip_type, start_time=end,
                          duration=c.duration, trim_in=c.trim_in, trim_out=c.trim_out, speed=c.speed,
                          properties_json=dict(c.properties_json or {}), color=c.color))
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.delete("/timeline/clips/{clip_id}")
def delete_clip(clip_id: str, ripple: bool = False, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    c, p = _clip_project(clip_id, db, user)
    start, dur, track = c.start_time, c.duration, c.track
    db.delete(c)
    if ripple:
        for other in track.clips:
            if other.id != clip_id and other.start_time >= start:
                other.start_time = round(other.start_time - dur, 3)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.patch("/timeline/tracks/{track_id}")
def update_track(track_id: str, body: dict, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    t = db.get(m.TimelineTrack, track_id)
    if not t:
        raise HTTPException(404, "Track not found")
    p = get_owned_project(t.project_id, db, user)
    for k in ("muted", "solo", "locked", "name"):
        if k in body:
            setattr(t, k, body[k])
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/projects/{project_id}/timeline/rebuild")
def rebuild(project_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    ps.rebuild_timeline(db, p)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/projects/{project_id}/audio-cues")
def add_cue(project_id: str, req: sch.AudioCueCreateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    db.add(m.AudioCue(project_id=p.id, **req.model_dump()))
    db.flush()
    db.refresh(p)
    ps.rebuild_timeline(db, p)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.patch("/audio-cues/{cue_id}")
def update_cue(cue_id: str, req: sch.AudioCueCreateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    c = db.get(m.AudioCue, cue_id)
    if not c:
        raise HTTPException(404, "Cue not found")
    p = get_owned_project(c.project_id, db, user)
    for k, v in req.model_dump().items():
        setattr(c, k, v)
    db.flush()
    ps.rebuild_timeline(db, p)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.delete("/audio-cues/{cue_id}")
def delete_cue(cue_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    c = db.get(m.AudioCue, cue_id)
    if not c:
        raise HTTPException(404, "Cue not found")
    p = get_owned_project(c.project_id, db, user)
    db.delete(c)
    db.flush()
    db.refresh(p)
    ps.rebuild_timeline(db, p)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/projects/{project_id}/script/realign")
def realign_script(project_id: str, body: dict, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    """Replace narration text without rebuilding visuals; retime beats and stretch unlocked shots to fit."""
    from app.agents.director_system import build_script_vo_plan
    from app.services.serializers import shot_to_dict
    p = get_owned_project(project_id, db, user)
    p.script_text = body.get("script_text", p.script_text)
    plan = build_script_vo_plan(p.prompt, p.script_text, [shot_to_dict(s) for s in p.shots])
    p.script_plan_json = plan
    vo_total = sum(b["duration"] + b["pause_after_s"] for b in plan["beats"])
    shot_total = sum(s.duration for s in p.shots) or 1
    if body.get("retime_shots", True) and vo_total > 0:
        ratio = vo_total / shot_total
        for s in p.shots:
            if not s.is_locked:
                s.duration = round(max(1.0, s.duration * ratio), 1)
    db.flush()
    db.refresh(p)
    ps.recompute_timing(p)
    ps.rebuild_timeline(db, p)
    ps.log_history(db, p.id, "Voice-over script realigned", f"{len(plan['beats'])} beats, {round(vo_total, 1)}s; approved shots preserved")
    db.commit()
    db.refresh(p)
    return project_full(p)


# ---------------- Exports ----------------

@router.get("/export/presets")
def export_presets():
    return EXPORT_PRESETS


@router.post("/projects/{project_id}/export")
def export_project(project_id: str, req: sch.ExportRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    if not p.shots and req.export_format not in ("json_project",):
        raise HTTPException(400, "Direct the project first — no shots to export.")
    try:
        filename, path = run_export(p, req.export_format, req.preset, req.resolution, req.fps, req.include_subtitles)
    except Exception as exc:
        raise HTTPException(500, f"Export failed: {exc}")
    rec = m.ExportRecord(project_id=p.id, export_format=req.export_format, preset=req.preset, filename=filename,
                         storage_path=str(path), download_url=f"/storage/exports/{filename}")
    db.add(rec)
    ps.log_history(db, p.id, "Export created", filename, actor=user.name)
    db.commit()
    return {"id": rec.id, "filename": filename, "download_url": rec.download_url, "size_bytes": path.stat().st_size}
