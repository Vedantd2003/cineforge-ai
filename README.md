# CineForge AI — AI Cinematic Director & Virtual Production Studio

**From Idea to Cinematic Production.**

CineForge AI is an interactive full-stack virtual production workspace that converts a prompt, script, voice-over, reference image or reference video into a complete directed film plan — including creative strategy, 15-agent multi-agent direction, editable storyboards, interactive 3D Virtual Camera Studio (Three.js / React Three Fiber), 11-beat action choreography, 31 visual styles + Spider-Verse Cinematic Engine, local FFmpeg reference video analysis, lighting & color grading, sound design, multi-track NLE timeline, model-specific prompt studio, quality review, RAG filmmaking knowledge base, and real PDF/CSV/JSON/SRT/WAV/MP4 exports.

## Quick Start (Local Development)

### 1. Backend (FastAPI + Python 3.13)
```powershell
cd backend
.\.venv\Scripts\uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

### 2. Frontend (Next.js + React + TypeScript + Three.js)
```powershell
cd frontend
npm run dev
```
Open `http://localhost:3000`

### 3. Docker Compose
```bash
docker compose up --build
```

## Key Features
- **14 Selectable Production Modes** (AI Cinematic Director, Cinematographer, Action Director, Storyboard Studio, Reference Video Director, Motion Graphics, Reel Director, Documentary, Advertisement, Mythology & Historical, Virtual Camera Studio, AI Video Editor, Prompt Engineering, Complete Production).
- **15-Agent Coordinated Director System** with shared project context, RAG cinematic knowledge retrieval, and clearly labeled **Demo Mode** (works free offline with zero API keys) plus server-side adapters for Google Gemini, OpenAI, Anthropic Claude, OpenRouter, and Ollama.
- **Interactive Storyboard Studio**: Drag-and-drop reorder, lock/approve shots, targeted single-shot regeneration (`full`, `image_only`, `prompt_only`, `alt_angle`), start/end frames, annotations, replacement image upload, and version history comparison + restore.
- **3D Virtual Camera Studio**: Real Three.js / React Three Fiber viewport with Perspective, Camera Preview, Top, Side, and Front views, focal length / FOV / aperture controls, 11 camera presets, keyframe scrubbing, and character/light blocking.
- **Local Reference Video Analyzer**: FFmpeg-powered scene boundary detection, brightness & palette extraction (with explicit "estimated" labels) and selective technique transfer.
- **Real Export Engine**: Storyboard PDF, Production Brief PDF, Shot List CSV, Project JSON, Prompt Collection MD, SRT/VTT subtitles, WAV audio guide, 3D Camera JSON, PNG Frames ZIP, Project Archive ZIP, and FFmpeg MP4/WebM animatics.

## Running Automated Tests
```powershell
cd backend
.\.venv\Scripts\python -m pytest -v tests
```
