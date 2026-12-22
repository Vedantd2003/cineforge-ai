"""Project persistence helpers: applying pipeline results, timeline building, history, versioning."""

from sqlalchemy.orm import Session

from app.models import db_models as m
from app.services.serializers import shot_snapshot

TRACK_LAYOUT = [
    ("V1 · Picture", "video", "#8B5CF6"),
    ("V2 · Graphics", "graphics", "#06B6D4"),
    ("FX · VFX", "vfx", "#F43F5E"),
    ("T1 · Text", "text", "#F59E0B"),
    ("S1 · Subtitles", "subtitle", "#94A3B8"),
    ("A1 · Voice-over", "audio", "#10B981"),
    ("A2 · Music", "audio", "#3B82F6"),
    ("A3 · SFX", "audio", "#EC4899"),
]


def log_history(db: Session, project_id: str, action: str, details: str = "", actor: str = "AI Director") -> None:
    db.add(m.ProjectHistory(project_id=project_id, action=action, details=details, actor=actor))


def save_shot_version(db: Session, shot: m.Shot, note: str) -> None:
    db.add(m.ShotVersion(shot_id=shot.id, version_number=shot.version, change_note=note, snapshot_json=shot_snapshot(shot)))


def recompute_timing(project: m.Project) -> None:
    cursor = 0.0
    for idx, s in enumerate(sorted(project.shots, key=lambda x: x.order_index)):
        s.order_index = idx
        s.shot_number = f"{idx + 1:02d}"
        s.start_time = round(cursor, 2)
        cursor += s.duration


def rebuild_timeline(db: Session, project: m.Project) -> None:
    """Video Editing Agent: build non-destructive multi-track timeline from shots, cues, script and graphics."""
    for t in list(project.timeline_tracks):
        db.delete(t)
    db.flush()

    tracks: dict[str, m.TimelineTrack] = {}
    for idx, (name, ttype, _color) in enumerate(TRACK_LAYOUT):
        t = m.TimelineTrack(project_id=project.id, name=name, track_type=ttype, order_index=idx)
        db.add(t)
        tracks[name] = t
    db.flush()

    shots = sorted(project.shots, key=lambda x: x.order_index)
    for s in shots:
        db.add(m.TimelineClip(
            track_id=tracks["V1 · Picture"].id, shot_id=s.id, label=f"S{s.shot_number} · {s.title}", clip_type="video",
            start_time=s.start_time, duration=s.duration, trim_in=0.0, trim_out=s.duration,
            transition_out=s.transition, color="#8B5CF6",
            properties_json={"thumbnail_url": s.thumbnail_url, "opacity": 1.0, "scale": 1.0, "position": [0, 0], "rotation": 0},
        ))
        if s.vfx:
            db.add(m.TimelineClip(
                track_id=tracks["FX · VFX"].id, shot_id=s.id, label=s.vfx[:40], clip_type="vfx",
                start_time=s.start_time, duration=s.duration, trim_out=s.duration, color="#F43F5E",
                properties_json={"intensity": 60},
            ))

    for layer in (project.motion_graphics_json or {}).get("layers", []):
        db.add(m.TimelineClip(
            track_id=tracks["V2 · Graphics"].id, label=layer.get("label", "Graphic"), clip_type="graphics",
            start_time=float(layer.get("start", 0)), duration=float(layer.get("duration", 2)),
            trim_out=float(layer.get("duration", 2)), color="#06B6D4", properties_json=layer,
        ))

    for beat in (project.script_plan_json or {}).get("beats", []):
        db.add(m.TimelineClip(
            track_id=tracks["S1 · Subtitles"].id, label=beat["sentence"], clip_type="subtitle",
            start_time=beat["start_time"], duration=beat["duration"], trim_out=beat["duration"], color="#64748B",
            properties_json={"text": beat["sentence"]},
        ))
        db.add(m.TimelineClip(
            track_id=tracks["A1 · Voice-over"].id, label=f"VO: {beat['sentence'][:30]}", clip_type="audio",
            start_time=beat["start_time"], duration=beat["duration"], trim_out=beat["duration"], color="#10B981",
            properties_json={"volume": 1.0},
        ))

    for cue in project.audio_cues:
        track = tracks["A2 · Music"] if cue.category in ("music", "ambience") else tracks["A3 · SFX"]
        db.add(m.TimelineClip(
            track_id=track.id, label=cue.name, clip_type="audio", start_time=cue.start_time, duration=cue.duration,
            trim_out=cue.duration, color="#3B82F6" if track is tracks["A2 · Music"] else "#EC4899",
            properties_json={"volume": cue.volume, "fade_in": cue.fade_in, "fade_out": cue.fade_out, "ducking": cue.ducking},
        ))


def apply_pipeline_result(db: Session, project: m.Project, result: dict, preserve_locked: bool = True) -> None:
    """Write orchestrator output into the DB while preserving user-approved/locked shots."""
    project.tagline = result["tagline"]
    project.is_demo_output = result["is_demo_output"]
    project.status = "directed"
    project.spiderverse_settings = result["spiderverse_settings"]
    project.lighting_color_json = result["lighting_color"]
    project.retention_plan_json = result["retention_plan"]
    project.script_plan_json = result["script_plan"]
    project.virtual_scene_json = result["virtual_scene"]
    project.motion_graphics_json = result["motion_graphics"]

    for st in list(project.strategies):
        db.delete(st)
    for st in result["strategies"]:
        db.add(m.CreativeStrategy(
            project_id=project.id, approach_type=st["approach_type"], is_selected=st["is_selected"],
            data_json={"label": st["label"], "summary": st["summary"], **st["data"]},
        ))

    for sc in list(project.scenes):
        db.delete(sc)
    db.flush()
    scene_map: dict[int, m.Scene] = {}
    for sc in result["scenes"]:
        obj = m.Scene(project_id=project.id, **sc)
        db.add(obj)
        scene_map[sc["scene_number"]] = obj
    db.flush()

    locked = {s.order_index: s for s in project.shots if s.is_locked} if preserve_locked else {}
    for s in list(project.shots):
        if s.order_index not in locked:
            db.delete(s)
    db.flush()

    for sd in result["shots"]:
        if sd["order_index"] in locked:
            continue
        sc = scene_map.get(sd["scene_number"])
        shot = m.Shot(project_id=project.id, scene_id=sc.id if sc else None, **sd)
        db.add(shot)
        db.flush()
        save_shot_version(db, shot, "Initial AI direction")

    if not project.visual_bible_assets:
        for a in result["visual_bible"]:
            db.add(m.VisualBibleAsset(project_id=project.id, **a))

    for c in list(project.audio_cues):
        db.delete(c)
    for c in result["audio_cues"]:
        db.add(m.AudioCue(project_id=project.id, **c))

    q = result["quality_review"]
    db.add(m.QualityReview(project_id=project.id, overall_score=q["overall_score"], summary=q["summary"],
                           metrics_json=q["metrics"], issues_json=q["issues"]))
    db.flush()
    db.refresh(project)
    recompute_timing(project)
    rebuild_timeline(db, project)
