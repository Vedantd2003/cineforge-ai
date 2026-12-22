"""CineForge AI — FastAPI application entrypoint."""

import time
from collections import defaultdict, deque

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api import projects, studio, system
from app.core.config import settings
from app.core.database import Base, engine
from app.models import db_models  # noqa: F401  (register models)

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="CineForge AI API",
    version=settings.app_version,
    description="AI Cinematic Director & Virtual Production Studio — From Idea to Cinematic Production.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_hits: dict[str, deque] = defaultdict(deque)
RATE_LIMIT, WINDOW = 240, 60.0


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    if request.url.path.startswith("/api"):
        ip = request.client.host if request.client else "local"
        now = time.time()
        q = _hits[ip]
        while q and now - q[0] > WINDOW:
            q.popleft()
        if len(q) >= RATE_LIMIT:
            return JSONResponse({"detail": "Rate limit exceeded. Slow down."}, status_code=429)
        q.append(now)
    return await call_next(request)


app.include_router(projects.router)
app.include_router(studio.router)
app.include_router(system.router)
app.mount("/storage", StaticFiles(directory=str(settings.storage_dir)), name="storage")


@app.get("/api/health")
def health():
    import shutil
    return {"status": "ok", "app": settings.app_name, "version": settings.app_version,
            "ffmpeg": bool(shutil.which("ffmpeg")), "default_provider": settings.default_ai_provider}


_frontend_dist = settings.base_dir.parent / "frontend" / "out"
if _frontend_dist.is_dir():
    app.mount("/", StaticFiles(directory=str(_frontend_dist), html=True), name="frontend")
