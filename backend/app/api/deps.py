from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token, hash_password
from app.models import db_models as m

LOCAL_USER_EMAIL = "local@cineforge.ai"


def get_current_user(authorization: str | None = Header(default=None), db: Session = Depends(get_db)) -> m.User:
    """Bearer-token auth with a local-only fallback user (local-only mode)."""
    if authorization and authorization.lower().startswith("bearer "):
        payload = decode_access_token(authorization.split(" ", 1)[1])
        if not payload:
            raise HTTPException(401, "Invalid or expired token")
        user = db.get(m.User, payload["sub"])
        if not user:
            raise HTTPException(401, "User not found")
        return user
    user = db.query(m.User).filter_by(email=LOCAL_USER_EMAIL).first()
    if not user:
        user = m.User(email=LOCAL_USER_EMAIL, name="Local Director", password_hash=hash_password("local-only-mode"))
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def get_owned_project(project_id: str, db: Session, user: m.User) -> m.Project:
    p = db.get(m.Project, project_id)
    if not p or (p.owner_id and p.owner_id != user.id):
        raise HTTPException(404, "Project not found")
    return p


def get_owned_shot(shot_id: str, db: Session, user: m.User) -> m.Shot:
    s = db.get(m.Shot, shot_id)
    if not s:
        raise HTTPException(404, "Shot not found")
    get_owned_project(s.project_id, db, user)
    return s
