"""Projects, AI Director pipeline, shots/storyboard, and assistant command routes."""

import time

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.agents.director_system import (
    apply_director_command,
    build_model_prompts,
    evaluate_quality_review,
    render_storyboard_frame,
    run_master_director_pipeline,
    _build_action_beats,
    _build_camera_3d,
)
from app.api.deps import get_current_user, get_owned_project, get_owned_shot
from app.core.database import get_db
from app.knowledge.style_library import get_style_by_slug
from app.models import db_models as m
from app.schemas import production as sch
from app.services import project_service as ps
from app.services.serializers import project_full, project_summary, shot_to_dict, job_to_dict

router = APIRouter(prefix="/api", tags=["projects"])


def _provider_creds(db: Session, provider: str) -> tuple[str, str, str]:
    cfg = db.query(m.ProviderConfig).filter_by(provider_name=provider).first()
    if cfg and cfg.enabled:
        return cfg.api_key_stored, cfg.default_model, cfg.base_url
    return "", "", ""


def _bible(project: m.Project) -> list[dict]:
    return [{"category": a.category, "name": a.name, "description": a.description} for a in project.visual_bible_assets]


@router.get("/projects")
def list_projects(db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    rows = db.query(m.Project).filter((m.Project.owner_id == user.id) | (m.Project.owner_id.is_(None))) \
        .order_by(m.Project.updated_at.desc()).all()
    return [project_summary(p) for p in rows]


@router.post("/projects")
def create_project(req: sch.ProjectCreateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = m.Project(owner_id=user.id, name=req.name, prompt=req.prompt, script_text=req.script_text,
                  production_mode=req.production_mode, settings_json=req.settings.model_dump())
    db.add(p)
    db.flush()
    ps.log_history(db, p.id, "Project created", req.prompt[:200], actor=user.name)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.get("/projects/{project_id}")
def get_project(project_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    return project_full(get_owned_project(project_id, db, user))


@router.patch("/projects/{project_id}")
def update_project(project_id: str, req: sch.ProjectUpdateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    data = req.model_dump(exclude_none=True)
    if "settings" in data:
        p.settings_json = {**(p.settings_json or {}), **data.pop("settings")}
    for k, v in data.items():
        setattr(p, k, v)
    ps.log_history(db, p.id, "Project updated (autosave)", ", ".join(req.model_dump(exclude_none=True).keys()), actor=user.name)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.delete("/projects/{project_id}")
def delete_project(project_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    db.delete(p)
    db.commit()
    return {"deleted": True}


@router.post("/projects/{project_id}/duplicate")
def duplicate_project(project_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    src = get_owned_project(project_id, db, user)
    p = m.Project(owner_id=user.id, name=f"{src.name} (Copy)", prompt=src.prompt, script_text=src.script_text,
                  production_mode=src.production_mode, settings_json=dict(src.settings_json or {}))
    db.add(p)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/projects/{project_id}/direct")
async def direct_project(project_id: str, req: sch.DirectProjectRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    """Run the full 15-agent Master Director pipeline. Locked shots are preserved."""
    p = get_owned_project(project_id, db, user)
    if req.prompt is not None:
        p.prompt = req.prompt
    if req.script_text is not None:
        p.script_text = req.script_text
    if req.production_mode:
        p.production_mode = req.production_mode
    if req.settings:
        p.settings_json = {**(p.settings_json or {}), **req.settings}
    if not (p.prompt or p.script_text).strip():
        raise HTTPException(400, "Provide a prompt or script for the AI Director.")

    job = m.GenerationJob(project_id=p.id, job_type="full_pipeline", provider=req.provider, status="running", progress=5,
                          logs_json=[{"t": time.time(), "msg": "Master Director interpreting creative intent"}])
    db.add(job)
    db.commit()
    started = time.time()
    try:
        key, model, base = _provider_creds(db, req.provider)
        result = await run_master_director_pipeline(
            p.id, p.prompt or p.script_text[:400], p.script_text, p.production_mode, p.settings_json or {},
            provider=req.provider, api_key=key, model=model, base_url=base,
        )
        ps.apply_pipeline_result(db, p, result)
        job.status = "completed"
        job.progress = 100
        job.is_demo = result["is_demo_output"]
        job.logs_json = job.logs_json + [{"t": time.time(), "msg": f"{a} completed"} for a in result["agents_executed"]] + \
            [{"t": time.time(), "msg": result["provider_note"]}]
        job.result_json = {"shots": len(result["shots"]), "duration_s": round(time.time() - started, 2),
                           "provider_note": result["provider_note"], "rag_principles": [r["title"] for r in result["rag_principles"]]}
        ps.log_history(db, p.id, "AI Director pipeline completed", result["provider_note"])
        db.commit()
    except Exception as exc:
        db.rollback()
        job = db.get(m.GenerationJob, job.id)
        job.status = "failed"
        job.logs_json = (job.logs_json or []) + [{"t": time.time(), "msg": f"Failed: {exc}"}]
        db.commit()
        raise HTTPException(500, f"Director pipeline failed: {exc}")
    db.refresh(p)
    return project_full(p)


@router.post("/projects/{project_id}/strategies/{strategy_id}/select")
def select_strategy(project_id: str, strategy_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    for st in p.strategies:
        st.is_selected = st.id == strategy_id
    ps.log_history(db, p.id, "Creative approach selected", strategy_id, actor=user.name)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.patch("/projects/{project_id}/strategies/{strategy_id}")
def edit_strategy(project_id: str, strategy_id: str, body: dict, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    st = next((s for s in p.strategies if s.id == strategy_id), None)
    if not st:
        raise HTTPException(404, "Strategy not found")
    st.data_json = {**(st.data_json or {}), **body}
    db.commit()
    db.refresh(p)
    return project_full(p)


# ---------------- Shots / Storyboard ----------------

@router.post("/projects/{project_id}/shots")
def add_shot(project_id: str, req: sch.ShotCreateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    style = get_style_by_slug((p.settings_json or {}).get("visual_style", "spider-verse-comic"))
    idx = len(p.shots)
    d = req.model_dump()
    shot = m.Shot(project_id=p.id, order_index=idx, shot_number=f"{idx + 1:02d}", **d)
    shot.camera_rationale = {"why_camera_moves": f"{req.camera_movement} motivated by: {req.purpose}"}
    shot.action_beats_json = _build_action_beats(req.character_action or req.description, req.duration, req.camera_movement, req.vfx, req.sound)
    shot.camera_3d_json = _build_camera_3d(idx, req.shot_size, req.camera_angle, req.lens, req.camera_movement, req.duration)
    shot.continuity_notes = "Match costume, lighting axis and screen direction to adjacent shots."
    sd = {**d, "shot_number": shot.shot_number, "start_time": 0.0, "continuity_notes": shot.continuity_notes}
    shot.prompts_json = build_model_prompts(sd, style, _bible(p))
    shot.thumbnail_url = render_storyboard_frame(p.id, shot.shot_number, req.title, req.shot_size, req.camera_angle, req.lens,
                                                 req.camera_movement, req.color_palette, "main", True)
    db.add(shot)
    db.flush()
    ps.save_shot_version(db, shot, "Shot created")
    db.refresh(p)
    ps.recompute_timing(p)
    ps.rebuild_timeline(db, p)
    ps.log_history(db, p.id, f"Shot added", req.title, actor=user.name)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.patch("/shots/{shot_id}")
def update_shot(shot_id: str, req: sch.ShotUpdateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    s = get_owned_shot(shot_id, db, user)
    data = req.model_dump(exclude_none=True)
    note = data.pop("change_note", None) or "Manual edit"
    only_status = set(data.keys()) <= {"approval_status", "is_locked", "annotations_json"}
    if s.is_locked and not only_status:
        raise HTTPException(423, "Shot is locked. Unlock it before editing.")
    for k, v in data.items():
        setattr(s, k, v)
    if not only_status:
        s.version += 1
        p = s.project
        style = get_style_by_slug((p.settings_json or {}).get("visual_style", "spider-verse-comic"))
        if "prompts_json" not in data:
            s.prompts_json = build_model_prompts(shot_to_dict(s), style, _bible(p))
        if any(k in data for k in ("lens", "camera_angle", "shot_size", "camera_movement", "duration")) and "camera_3d_json" not in data:
            s.camera_3d_json = _build_camera_3d(s.order_index, s.shot_size, s.camera_angle, s.lens, s.camera_movement, s.duration)
        db.flush()
        ps.save_shot_version(db, s, note)
        if "duration" in data:
            db.refresh(p)
            ps.recompute_timing(p)
            ps.rebuild_timeline(db, p)
    ps.log_history(db, s.project_id, f"Shot {s.shot_number} updated", note, actor=user.name)
    db.commit()
    db.refresh(s.project)
    return project_full(s.project)


@router.delete("/shots/{shot_id}")
def delete_shot(shot_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    s = get_owned_shot(shot_id, db, user)
    if s.is_locked:
        raise HTTPException(423, "Shot is locked.")
    p = s.project
    db.delete(s)
    db.flush()
    db.refresh(p)
    ps.recompute_timing(p)
    ps.rebuild_timeline(db, p)
    ps.log_history(db, p.id, "Shot deleted", s.title, actor=user.name)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/shots/{shot_id}/duplicate")
def duplicate_shot(shot_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    s = get_owned_shot(shot_id, db, user)
    p = s.project
    for other in p.shots:
        if other.order_index > s.order_index:
            other.order_index += 1
    from app.services.serializers import shot_snapshot
    snap = shot_snapshot(s)
    snap.update({"order_index": s.order_index + 1, "title": f"{s.title} (Alt)", "approval_status": "pending", "is_locked": False})
    dup = m.Shot(project_id=p.id, scene_id=s.scene_id, **snap)
    db.add(dup)
    db.flush()
    db.refresh(p)
    ps.recompute_timing(p)
    ps.rebuild_timeline(db, p)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/projects/{project_id}/shots/reorder")
def reorder_shots(project_id: str, req: sch.ShotReorderRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    pos = {sid: i for i, sid in enumerate(req.shot_ids)}
    for s in p.shots:
        s.order_index = pos.get(s.id, len(pos) + s.order_index)
    db.flush()
    db.refresh(p)
    ps.recompute_timing(p)
    ps.rebuild_timeline(db, p)
    ps.log_history(db, p.id, "Shots reordered", actor=user.name)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/shots/{shot_id}/regenerate")
def regenerate_shot(shot_id: str, req: sch.ShotRegenerateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    """Targeted regeneration of a single shot — never rebuilds the whole project."""
    s = get_owned_shot(shot_id, db, user)
    if s.is_locked:
        raise HTTPException(423, "Shot is locked.")
    p = s.project
    style = get_style_by_slug((p.settings_json or {}).get("visual_style", "spider-verse-comic"))
    variant = f"v{s.version + 1}"
    if req.mode == "alt_angle":
        alts = [("High angle", "18mm", "Crane down"), ("Extreme low angle", "14mm", "Arc shot"),
                ("Over-the-shoulder shot", "50mm", "Rack focus"), ("Bird's-eye view", "24mm", "Pedestal")]
        a, l, mv = alts[s.version % len(alts)]
        s.camera_angle, s.lens, s.camera_movement = a, l, mv
        s.camera_3d_json = _build_camera_3d(s.order_index, s.shot_size, a, l, mv, s.duration)
    if req.instruction and req.mode in ("full", "prompt_only"):
        updates, _ = apply_director_command(req.instruction, shot_to_dict(s), style, _bible(p), p.id)
        for k, v in updates.items():
            setattr(s, k, v)
    if req.mode in ("full", "prompt_only", "alt_angle"):
        s.prompts_json = build_model_prompts(shot_to_dict(s), style, _bible(p))
    if req.mode in ("full", "image_only", "alt_angle"):
        pal = s.color_palette or style["config"]["color_palette"]
        s.thumbnail_url = render_storyboard_frame(p.id, s.shot_number, s.title + variant, s.shot_size, s.camera_angle, s.lens, s.camera_movement, pal, "main")
        s.start_frame_url = render_storyboard_frame(p.id, s.shot_number, s.title + variant, s.shot_size, s.camera_angle, s.lens, s.camera_movement, pal, "start")
        s.end_frame_url = render_storyboard_frame(p.id, s.shot_number, s.title + variant, s.shot_size, s.camera_angle, s.lens, s.camera_movement, pal, "end")
    s.version += 1
    s.approval_status = "pending"
    db.flush()
    ps.save_shot_version(db, s, f"Regenerated ({req.mode}) {req.instruction[:80]}")
    db.add(m.GenerationJob(project_id=p.id, job_type=f"shot_regen_{req.mode}", provider=req.provider, status="completed",
                           progress=100, is_demo=True, logs_json=[{"t": time.time(), "msg": f"Shot {s.shot_number} regenerated ({req.mode})"}]))
    ps.rebuild_timeline(db, p)
    ps.log_history(db, p.id, f"Shot {s.shot_number} regenerated", req.mode, actor=user.name)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.get("/shots/{shot_id}/versions")
def shot_versions(shot_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    s = get_owned_shot(shot_id, db, user)
    return [{"id": v.id, "version_number": v.version_number, "change_note": v.change_note, "snapshot": v.snapshot_json,
             "created_at": v.created_at.isoformat()} for v in sorted(s.versions, key=lambda v: v.created_at, reverse=True)]


@router.post("/shots/{shot_id}/versions/{version_id}/restore")
def restore_version(shot_id: str, version_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    s = get_owned_shot(shot_id, db, user)
    v = db.get(m.ShotVersion, version_id)
    if not v or v.shot_id != s.id:
        raise HTTPException(404, "Version not found")
    keep_order = s.order_index
    for k, val in v.snapshot_json.items():
        if k != "order_index":
            setattr(s, k, val)
    s.order_index = keep_order
    s.version += 1
    db.flush()
    ps.save_shot_version(db, s, f"Restored v{v.version_number}")
    p = s.project
    db.refresh(p)
    ps.recompute_timing(p)
    ps.rebuild_timeline(db, p)
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/projects/{project_id}/assistant")
def assistant_command(project_id: str, req: sch.AssistantCommandRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    """AI assistant: parses the command, resolves the target shot(s), and modifies only those."""
    import re
    p = get_owned_project(project_id, db, user)
    if not p.shots:
        raise HTTPException(400, "Direct the project first to create shots.")
    style = get_style_by_slug((p.settings_json or {}).get("visual_style", "spider-verse-comic"))
    targets: list[m.Shot] = []
    matches = re.findall(r"shots?\s*0?(\d+)(?:\s*(?:and|&|,|-|to)\s*0?(\d+))?", req.command.lower())
    nums = [int(num) for pair in matches for num in pair if num]
    if req.shot_id:
        targets = [s for s in p.shots if s.id == req.shot_id]
    elif nums:
        targets = [s for s in p.shots if int(s.shot_number) in nums]
    if not targets:
        targets = [p.shots[0]] if "first" in req.command.lower() else [p.shots[-1]] if "last" in req.command.lower() else []
    if not targets:
        # Sequence-wide command
        targets = [s for s in p.shots if not s.is_locked]
    changes = []
    for s in targets:
        if s.is_locked:
            changes.append({"shot_number": s.shot_number, "note": "Skipped — shot is locked/approved."})
            continue
        updates, note = apply_director_command(req.command, shot_to_dict(s), style, _bible(p), p.id, p.is_demo_output)
        for k, v in updates.items():
            setattr(s, k, v)
        s.version += 1
        db.flush()
        ps.save_shot_version(db, s, f"Assistant: {req.command[:100]}")
        changes.append({"shot_number": s.shot_number, "note": note, "fields": [k for k in updates if k not in ("prompts_json", "camera_3d_json", "thumbnail_url")]})
    ps.rebuild_timeline(db, p)
    ps.log_history(db, p.id, "AI Assistant command", req.command, actor=user.name)
    db.commit()
    db.refresh(p)
    return {"project": project_full(p), "changes": changes,
            "reply": f"Applied to {len([c for c in changes if 'fields' in c])} shot(s). " + " | ".join(f"S{c['shot_number']}: {c['note']}" for c in changes)}


@router.post("/projects/{project_id}/review")
def run_review(project_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    q = evaluate_quality_review([shot_to_dict(s) for s in p.shots], _bible(p))
    db.add(m.QualityReview(project_id=p.id, overall_score=q["overall_score"], summary=q["summary"], metrics_json=q["metrics"], issues_json=q["issues"]))
    ps.log_history(db, p.id, "Quality review run", q["summary"])
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.post("/projects/{project_id}/review/apply-fix")
def apply_fix(project_id: str, req: sch.ApplyFixRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    review = db.get(m.QualityReview, req.review_id)
    if not review or review.project_id != p.id or req.issue_index >= len(review.issues_json):
        raise HTTPException(404, "Issue not found")
    issues = [dict(i) for i in review.issues_json]
    issue = issues[req.issue_index]
    shot = next((s for s in p.shots if s.shot_number == issue["shot_number"]), None)
    if not shot:
        raise HTTPException(404, "Target shot no longer exists")
    if shot.is_locked:
        raise HTTPException(423, "Target shot is locked.")
    style = get_style_by_slug((p.settings_json or {}).get("visual_style", "spider-verse-comic"))
    for k, v in issue.get("fix_patch", {}).items():
        setattr(shot, k, v)
    shot.version += 1
    shot.prompts_json = build_model_prompts(shot_to_dict(shot), style, _bible(p))
    shot.camera_3d_json = _build_camera_3d(shot.order_index, shot.shot_size, shot.camera_angle, shot.lens, shot.camera_movement, shot.duration)
    db.flush()
    ps.save_shot_version(db, shot, f"QC fix: {issue['recommended_fix']}")
    # Status is "applied_pending_review" — not claimed fixed until a fresh review confirms it.
    issue["status"] = "applied_pending_review"
    issues[req.issue_index] = issue
    review.issues_json = issues
    db.refresh(p)
    ps.recompute_timing(p)
    ps.rebuild_timeline(db, p)
    ps.log_history(db, p.id, f"QC fix applied to shot {shot.shot_number}", issue["recommended_fix"])
    db.commit()
    db.refresh(p)
    return project_full(p)


@router.get("/projects/{project_id}/jobs")
def list_jobs(project_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    p = get_owned_project(project_id, db, user)
    return [job_to_dict(j) for j in sorted(p.generation_jobs, key=lambda j: j.created_at, reverse=True)]


@router.post("/jobs/{job_id}/cancel")
def cancel_job(job_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    j = db.get(m.GenerationJob, job_id)
    if not j:
        raise HTTPException(404, "Job not found")
    get_owned_project(j.project_id, db, user)
    if j.status in ("queued", "running"):
        j.status = "cancelled"
    db.commit()
    return job_to_dict(j)
