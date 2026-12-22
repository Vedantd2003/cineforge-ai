"""Converts ORM entities to JSON-safe dicts for API responses."""

from app.models import db_models as m

SHOT_FIELDS = [
    "id", "project_id", "scene_id", "order_index", "shot_number", "scene_number", "title", "purpose",
    "description", "start_time", "duration", "shot_size", "camera_angle", "lens", "camera_movement",
    "composition", "camera_rationale", "character_action", "action_beats_json", "lighting", "mood",
    "color_palette", "animation_direction", "vfx", "sound", "transition", "continuity_notes",
    "thumbnail_url", "start_frame_url", "end_frame_url", "prompts_json", "camera_3d_json",
    "annotations_json", "approval_status", "is_locked", "version",
]

SHOT_SNAPSHOT_FIELDS = [f for f in SHOT_FIELDS if f not in ("id", "project_id", "scene_id", "version")]


def shot_to_dict(s: m.Shot) -> dict:
    return {f: getattr(s, f) for f in SHOT_FIELDS}


def shot_snapshot(s: m.Shot) -> dict:
    return {f: getattr(s, f) for f in SHOT_SNAPSHOT_FIELDS}


def project_summary(p: m.Project) -> dict:
    return {
        "id": p.id,
        "name": p.name,
        "tagline": p.tagline,
        "prompt": p.prompt,
        "production_mode": p.production_mode,
        "status": p.status,
        "is_demo_output": p.is_demo_output,
        "shot_count": len(p.shots),
        "duration_seconds": round(sum(s.duration for s in p.shots), 1),
        "thumbnail_url": p.shots[0].thumbnail_url if p.shots else "",
        "updated_at": p.updated_at.isoformat() if p.updated_at else None,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


def project_full(p: m.Project) -> dict:
    return {
        **project_summary(p),
        "script_text": p.script_text,
        "settings": p.settings_json or {},
        "spiderverse_settings": p.spiderverse_settings or {},
        "lighting_color": p.lighting_color_json or {},
        "retention_plan": p.retention_plan_json or {},
        "script_plan": p.script_plan_json or {},
        "virtual_scene": p.virtual_scene_json or {},
        "motion_graphics": p.motion_graphics_json or {},
        "strategies": [
            {"id": st.id, "approach_type": st.approach_type, "is_selected": st.is_selected, **(st.data_json or {})}
            for st in p.strategies
        ],
        "scenes": [
            {"id": sc.id, "scene_number": sc.scene_number, "title": sc.title, "location": sc.location,
             "time_of_day": sc.time_of_day, "emotional_beat": sc.emotional_beat, "summary": sc.summary}
            for sc in p.scenes
        ],
        "shots": [shot_to_dict(s) for s in p.shots],
        "visual_bible": [
            {"id": a.id, "category": a.category, "name": a.name, "description": a.description,
             "attributes_json": a.attributes_json, "reference_images": a.reference_images}
            for a in p.visual_bible_assets
        ],
        "assets": [
            {"id": a.id, "asset_type": a.asset_type, "filename": a.filename, "public_url": a.public_url,
             "size_bytes": a.size_bytes, "metadata_json": a.metadata_json,
             "created_at": a.created_at.isoformat() if a.created_at else None}
            for a in p.assets
        ],
        "reference_analyses": [
            {"id": r.id, "filename": r.filename, "duration_seconds": r.duration_seconds, "analysis": r.analysis_json}
            for r in p.reference_analyses
        ],
        "timeline_tracks": [
            {"id": t.id, "name": t.name, "track_type": t.track_type, "order_index": t.order_index,
             "muted": t.muted, "solo": t.solo, "locked": t.locked,
             "clips": [
                 {"id": c.id, "track_id": c.track_id, "shot_id": c.shot_id, "label": c.label, "clip_type": c.clip_type,
                  "start_time": c.start_time, "duration": c.duration, "trim_in": c.trim_in, "trim_out": c.trim_out,
                  "speed": c.speed, "transition_in": c.transition_in, "transition_out": c.transition_out,
                  "properties_json": c.properties_json, "color": c.color}
                 for c in t.clips
             ]}
            for t in p.timeline_tracks
        ],
        "audio_cues": [
            {"id": a.id, "category": a.category, "name": a.name, "start_time": a.start_time, "duration": a.duration,
             "volume": a.volume, "fade_in": a.fade_in, "fade_out": a.fade_out, "ducking": a.ducking, "notes": a.notes}
            for a in p.audio_cues
        ],
        "quality_reviews": [
            {"id": q.id, "overall_score": q.overall_score, "summary": q.summary, "metrics": q.metrics_json,
             "issues": q.issues_json, "created_at": q.created_at.isoformat() if q.created_at else None}
            for q in sorted(p.quality_reviews, key=lambda x: x.created_at, reverse=True)
        ],
        "generation_jobs": [job_to_dict(j) for j in sorted(p.generation_jobs, key=lambda x: x.created_at, reverse=True)[:30]],
        "exports": [
            {"id": e.id, "export_format": e.export_format, "preset": e.preset, "filename": e.filename,
             "download_url": e.download_url, "status": e.status,
             "created_at": e.created_at.isoformat() if e.created_at else None}
            for e in sorted(p.exports, key=lambda x: x.created_at, reverse=True)
        ],
        "history": [
            {"id": h.id, "action": h.action, "actor": h.actor, "details": h.details,
             "created_at": h.created_at.isoformat() if h.created_at else None}
            for h in sorted(p.history, key=lambda x: x.created_at, reverse=True)[:60]
        ],
    }


def job_to_dict(j: m.GenerationJob) -> dict:
    return {
        "id": j.id, "job_type": j.job_type, "provider": j.provider, "status": j.status, "progress": j.progress,
        "estimated_cost_usd": j.estimated_cost_usd, "tokens_used": j.tokens_used, "is_demo": j.is_demo,
        "logs": j.logs_json, "result": j.result_json,
        "created_at": j.created_at.isoformat() if j.created_at else None,
    }
