"""Library (camera/lens/lighting), providers, knowledge base, and auth routes."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.knowledge.cinematic_kb import (
    ACTION_BEATS_TEMPLATE, BUILTIN_KNOWLEDGE_BASE, CAMERA_ANGLES, CAMERA_MOVEMENTS, COMPOSITION_TECHNIQUES,
    DEFAULT_SPIDERVERSE_SETTINGS, LENS_LIBRARY, LIGHTING_PRESETS, PRODUCTION_MODES, SHOT_SIZES, retrieve_relevant_principles,
)
from app.models import db_models as m
from app.providers.ai_providers import PROMPT_TARGET_MODELS, PROVIDER_CAPABILITY_REGISTRY, mask_api_key
from app.schemas import production as sch

router = APIRouter(prefix="/api", tags=["system"])

TRANSITIONS = ["Hard cut", "Cross dissolve", "Fade", "Dip to black", "Match cut", "Whip pan", "Motion blur transition",
               "Mask reveal", "Foreground wipe", "Comic panel transition", "Graphic transition", "Zoom transition",
               "Light transition", "L-cut", "J-cut"]


@router.get("/library")
def library():
    return {
        "production_modes": PRODUCTION_MODES, "shot_sizes": SHOT_SIZES, "camera_angles": CAMERA_ANGLES,
        "camera_movements": CAMERA_MOVEMENTS, "lenses": LENS_LIBRARY, "compositions": COMPOSITION_TECHNIQUES,
        "lighting_presets": LIGHTING_PRESETS, "action_beats": ACTION_BEATS_TEMPLATE, "transitions": TRANSITIONS,
        "spiderverse_defaults": DEFAULT_SPIDERVERSE_SETTINGS, "prompt_targets": PROMPT_TARGET_MODELS,
    }


@router.get("/providers")
def providers(db: Session = Depends(get_db)):
    cfgs = {c.provider_name: c for c in db.query(m.ProviderConfig).all()}
    out = []
    for key, cap in PROVIDER_CAPABILITY_REGISTRY.items():
        c = cfgs.get(key)
        out.append({"id": key, **cap, "enabled": key == "demo" or bool(c and c.enabled),
                    "api_key_masked": c.api_key_masked if c else "", "configured": key == "demo" or bool(c and (c.api_key_stored or key == "ollama")),
                    "default_model_override": c.default_model if c else "", "base_url": c.base_url if c else "",
                    "budget_limit_usd": c.budget_limit_usd if c else 10.0, "total_spend_usd": c.total_spend_usd if c else 0.0})
    return out


@router.put("/providers/{provider}")
def update_provider(provider: str, req: sch.ProviderConfigUpdateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    """Stores keys server-side only; responses only ever include a masked key."""
    if provider not in PROVIDER_CAPABILITY_REGISTRY or provider == "demo":
        raise HTTPException(404, "Unknown provider")
    c = db.query(m.ProviderConfig).filter_by(provider_name=provider).first() or m.ProviderConfig(provider_name=provider)
    c.enabled = req.enabled
    if req.api_key:
        c.api_key_stored = req.api_key
        c.api_key_masked = mask_api_key(req.api_key)
    c.default_model = req.default_model
    c.base_url = req.base_url
    c.budget_limit_usd = req.budget_limit_usd
    db.add(c)
    db.commit()
    return {"ok": True, "provider": provider, "api_key_masked": c.api_key_masked}


@router.get("/knowledge")
def knowledge(q: str = "", category: str = "", db: Session = Depends(get_db)):
    user_notes = [{"id": n.id, "category": n.category, "title": n.title, "content": n.content, "tags": n.tags, "is_user_note": True}
                  for n in db.query(m.KnowledgeNote).all()]
    items = [{"id": f"kb-{i}", **e, "is_user_note": False} for i, e in enumerate(BUILTIN_KNOWLEDGE_BASE)] + user_notes
    if category:
        items = [i for i in items if i["category"] == category]
    if q:
        ql = q.lower()
        items = [i for i in items if ql in (i["title"] + i["content"] + " ".join(i["tags"])).lower()]
    return items


@router.get("/knowledge/retrieve")
def knowledge_retrieve(prompt: str, emotion: str = ""):
    return retrieve_relevant_principles(prompt, emotion)


@router.post("/knowledge")
def add_knowledge(req: sch.KnowledgeNoteCreateRequest, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    n = m.KnowledgeNote(category=req.category, title=req.title, content=req.content, tags=req.tags, is_user_note=True)
    db.add(n)
    db.commit()
    return {"id": n.id}


@router.delete("/knowledge/{note_id}")
def delete_knowledge(note_id: str, db: Session = Depends(get_db), user: m.User = Depends(get_current_user)):
    n = db.get(m.KnowledgeNote, note_id)
    if not n:
        raise HTTPException(404, "Note not found")
    db.delete(n)
    db.commit()
    return {"deleted": True}


@router.post("/auth/register")
def register(req: sch.AuthRegisterRequest, db: Session = Depends(get_db)):
    if db.query(m.User).filter_by(email=req.email.lower()).first():
        raise HTTPException(409, "Email already registered")
    u = m.User(email=req.email.lower(), name=req.name, password_hash=hash_password(req.password))
    db.add(u)
    db.commit()
    return {"token": create_access_token(u.id, u.email), "user": {"id": u.id, "email": u.email, "name": u.name}}


@router.post("/auth/login")
def login(req: sch.AuthLoginRequest, db: Session = Depends(get_db)):
    u = db.query(m.User).filter_by(email=req.email.lower()).first()
    if not u or not verify_password(req.password, u.password_hash):
        raise HTTPException(401, "Invalid credentials")
    return {"token": create_access_token(u.id, u.email), "user": {"id": u.id, "email": u.email, "name": u.name}}


@router.get("/auth/me")
def me(user: m.User = Depends(get_current_user)):
    return {"id": user.id, "email": user.email, "name": user.name, "local_mode": user.email == "local@cineforge.ai"}
