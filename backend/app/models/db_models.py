import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_id() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120), default="Director")
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    projects: Mapped[list["Project"]] = relationship(back_populates="owner", cascade="all, delete-orphan")


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    owner_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(200))
    tagline: Mapped[str] = mapped_column(String(300), default="")
    prompt: Mapped[str] = mapped_column(Text, default="")
    script_text: Mapped[str] = mapped_column(Text, default="")
    production_mode: Mapped[str] = mapped_column(String(80), default="ai_cinematic_director")
    status: Mapped[str] = mapped_column(String(40), default="draft")
    is_demo_output: Mapped[bool] = mapped_column(Boolean, default=True)
    settings_json: Mapped[dict] = mapped_column(JSON, default=dict)
    spiderverse_settings: Mapped[dict] = mapped_column(JSON, default=dict)
    lighting_color_json: Mapped[dict] = mapped_column(JSON, default=dict)
    retention_plan_json: Mapped[dict] = mapped_column(JSON, default=dict)
    script_plan_json: Mapped[dict] = mapped_column(JSON, default=dict)
    virtual_scene_json: Mapped[dict] = mapped_column(JSON, default=dict)
    motion_graphics_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    owner: Mapped["User | None"] = relationship(back_populates="projects")
    strategies: Mapped[list["CreativeStrategy"]] = relationship(back_populates="project", cascade="all, delete-orphan")
    scenes: Mapped[list["Scene"]] = relationship(back_populates="project", cascade="all, delete-orphan", order_by="Scene.scene_number")
    shots: Mapped[list["Shot"]] = relationship(back_populates="project", cascade="all, delete-orphan", order_by="Shot.order_index")
    visual_bible_assets: Mapped[list["VisualBibleAsset"]] = relationship(back_populates="project", cascade="all, delete-orphan")
    assets: Mapped[list["MediaAsset"]] = relationship(back_populates="project", cascade="all, delete-orphan")
    reference_analyses: Mapped[list["ReferenceAnalysis"]] = relationship(back_populates="project", cascade="all, delete-orphan")
    timeline_tracks: Mapped[list["TimelineTrack"]] = relationship(back_populates="project", cascade="all, delete-orphan", order_by="TimelineTrack.order_index")
    audio_cues: Mapped[list["AudioCue"]] = relationship(back_populates="project", cascade="all, delete-orphan", order_by="AudioCue.start_time")
    generation_jobs: Mapped[list["GenerationJob"]] = relationship(back_populates="project", cascade="all, delete-orphan")
    quality_reviews: Mapped[list["QualityReview"]] = relationship(back_populates="project", cascade="all, delete-orphan")
    exports: Mapped[list["ExportRecord"]] = relationship(back_populates="project", cascade="all, delete-orphan")
    history: Mapped[list["ProjectHistory"]] = relationship(back_populates="project", cascade="all, delete-orphan")


class CreativeStrategy(Base):
    __tablename__ = "creative_strategies"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    approach_type: Mapped[str] = mapped_column(String(50), default="bold_cinematic")  # safe_professional, bold_cinematic, experimental_ambitious
    is_selected: Mapped[bool] = mapped_column(Boolean, default=True)
    data_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    project: Mapped["Project"] = relationship(back_populates="strategies")


class Scene(Base):
    __tablename__ = "scenes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    scene_number: Mapped[int] = mapped_column(Integer, default=1)
    title: Mapped[str] = mapped_column(String(200))
    location: Mapped[str] = mapped_column(String(200), default="")
    time_of_day: Mapped[str] = mapped_column(String(80), default="Dusk")
    emotional_beat: Mapped[str] = mapped_column(String(200), default="")
    summary: Mapped[str] = mapped_column(Text, default="")

    project: Mapped["Project"] = relationship(back_populates="scenes")
    shots: Mapped[list["Shot"]] = relationship(back_populates="scene")


class Shot(Base):
    __tablename__ = "shots"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    scene_id: Mapped[str | None] = mapped_column(ForeignKey("scenes.id", ondelete="SET NULL"), nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    shot_number: Mapped[str] = mapped_column(String(20), default="01")
    scene_number: Mapped[int] = mapped_column(Integer, default=1)
    title: Mapped[str] = mapped_column(String(200), default="")
    purpose: Mapped[str] = mapped_column(String(250), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    start_time: Mapped[float] = mapped_column(Float, default=0.0)
    duration: Mapped[float] = mapped_column(Float, default=3.0)

    # Cinematography
    shot_size: Mapped[str] = mapped_column(String(80), default="Wide shot")
    camera_angle: Mapped[str] = mapped_column(String(80), default="Eye-level")
    lens: Mapped[str] = mapped_column(String(40), default="35mm")
    camera_movement: Mapped[str] = mapped_column(String(100), default="Slow push-in")
    composition: Mapped[str] = mapped_column(String(120), default="Rule of thirds")
    camera_rationale: Mapped[dict] = mapped_column(JSON, default=dict)

    # Action, Lighting, VFX, Animation, Sound, Editing
    character_action: Mapped[str] = mapped_column(Text, default="")
    action_beats_json: Mapped[list] = mapped_column(JSON, default=list)
    lighting: Mapped[str] = mapped_column(String(250), default="")
    mood: Mapped[str] = mapped_column(String(120), default="")
    color_palette: Mapped[list] = mapped_column(JSON, default=list)
    animation_direction: Mapped[str] = mapped_column(Text, default="")
    vfx: Mapped[str] = mapped_column(Text, default="")
    sound: Mapped[str] = mapped_column(Text, default="")
    transition: Mapped[str] = mapped_column(String(120), default="Hard cut")
    continuity_notes: Mapped[str] = mapped_column(Text, default="")

    # Storyboard visuals & prompts
    thumbnail_url: Mapped[str] = mapped_column(String(500), default="")
    start_frame_url: Mapped[str] = mapped_column(String(500), default="")
    end_frame_url: Mapped[str] = mapped_column(String(500), default="")
    prompts_json: Mapped[dict] = mapped_column(JSON, default=dict)
    camera_3d_json: Mapped[dict] = mapped_column(JSON, default=dict)
    annotations_json: Mapped[list] = mapped_column(JSON, default=list)

    # Workflow
    approval_status: Mapped[str] = mapped_column(String(30), default="pending")  # pending, approved, rejected
    is_locked: Mapped[bool] = mapped_column(Boolean, default=False)
    version: Mapped[int] = mapped_column(Integer, default=1)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    project: Mapped["Project"] = relationship(back_populates="shots")
    scene: Mapped["Scene | None"] = relationship(back_populates="shots")
    versions: Mapped[list["ShotVersion"]] = relationship(back_populates="shot", cascade="all, delete-orphan")


class ShotVersion(Base):
    __tablename__ = "shot_versions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    shot_id: Mapped[str] = mapped_column(ForeignKey("shots.id", ondelete="CASCADE"), index=True)
    version_number: Mapped[int] = mapped_column(Integer, default=1)
    change_note: Mapped[str] = mapped_column(String(300), default="")
    snapshot_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    shot: Mapped["Shot"] = relationship(back_populates="versions")


class VisualBibleAsset(Base):
    __tablename__ = "visual_bible_assets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    category: Mapped[str] = mapped_column(String(40))  # character, environment, object, style
    name: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default="")
    attributes_json: Mapped[dict] = mapped_column(JSON, default=dict)
    reference_images: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    project: Mapped["Project"] = relationship(back_populates="visual_bible_assets")


class VisualStylePreset(Base):
    __tablename__ = "visual_style_presets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(80), default="Cinematic")
    is_builtin: Mapped[bool] = mapped_column(Boolean, default=True)
    config_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class MediaAsset(Base):
    __tablename__ = "media_assets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    asset_type: Mapped[str] = mapped_column(String(40))  # image, video, audio, subtitle, pdf, lut
    filename: Mapped[str] = mapped_column(String(255))
    storage_path: Mapped[str] = mapped_column(String(500))
    public_url: Mapped[str] = mapped_column(String(500))
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    project: Mapped["Project"] = relationship(back_populates="assets")


class ReferenceAnalysis(Base):
    __tablename__ = "reference_analyses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    filename: Mapped[str] = mapped_column(String(255))
    duration_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    analysis_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    project: Mapped["Project"] = relationship(back_populates="reference_analyses")


class TimelineTrack(Base):
    __tablename__ = "timeline_tracks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    track_type: Mapped[str] = mapped_column(String(40))  # video, audio, text, subtitle, graphics, vfx, adjustment
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    muted: Mapped[bool] = mapped_column(Boolean, default=False)
    solo: Mapped[bool] = mapped_column(Boolean, default=False)
    locked: Mapped[bool] = mapped_column(Boolean, default=False)

    project: Mapped["Project"] = relationship(back_populates="timeline_tracks")
    clips: Mapped[list["TimelineClip"]] = relationship(back_populates="track", cascade="all, delete-orphan", order_by="TimelineClip.start_time")


class TimelineClip(Base):
    __tablename__ = "timeline_clips"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    track_id: Mapped[str] = mapped_column(ForeignKey("timeline_tracks.id", ondelete="CASCADE"), index=True)
    shot_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    label: Mapped[str] = mapped_column(String(200))
    clip_type: Mapped[str] = mapped_column(String(40), default="video")
    start_time: Mapped[float] = mapped_column(Float, default=0.0)
    duration: Mapped[float] = mapped_column(Float, default=3.0)
    trim_in: Mapped[float] = mapped_column(Float, default=0.0)
    trim_out: Mapped[float] = mapped_column(Float, default=3.0)
    speed: Mapped[float] = mapped_column(Float, default=1.0)
    transition_in: Mapped[str] = mapped_column(String(80), default="Hard cut")
    transition_out: Mapped[str] = mapped_column(String(80), default="Hard cut")
    properties_json: Mapped[dict] = mapped_column(JSON, default=dict)
    color: Mapped[str] = mapped_column(String(30), default="#3B82F6")

    track: Mapped["TimelineTrack"] = relationship(back_populates="clips")


class AudioCue(Base):
    __tablename__ = "audio_cues"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    category: Mapped[str] = mapped_column(String(50))  # voice_over, music, sfx, ambience, transition, impact
    name: Mapped[str] = mapped_column(String(200))
    start_time: Mapped[float] = mapped_column(Float, default=0.0)
    duration: Mapped[float] = mapped_column(Float, default=2.0)
    volume: Mapped[float] = mapped_column(Float, default=0.8)
    fade_in: Mapped[float] = mapped_column(Float, default=0.1)
    fade_out: Mapped[float] = mapped_column(Float, default=0.2)
    ducking: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str] = mapped_column(Text, default="")

    project: Mapped["Project"] = relationship(back_populates="audio_cues")


class GenerationJob(Base):
    __tablename__ = "generation_jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    job_type: Mapped[str] = mapped_column(String(60))  # full_pipeline, shot_regen, image_gen, video_gen, export_mp4
    provider: Mapped[str] = mapped_column(String(60), default="demo")
    status: Mapped[str] = mapped_column(String(30), default="queued")  # queued, running, completed, failed, cancelled
    progress: Mapped[int] = mapped_column(Integer, default=0)
    estimated_cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    tokens_used: Mapped[int] = mapped_column(Integer, default=0)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    logs_json: Mapped[list] = mapped_column(JSON, default=list)
    result_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    project: Mapped["Project"] = relationship(back_populates="generation_jobs")


class ProviderConfig(Base):
    __tablename__ = "provider_configs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    provider_name: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    api_key_masked: Mapped[str] = mapped_column(String(120), default="")
    api_key_stored: Mapped[str] = mapped_column(Text, default="")
    default_model: Mapped[str] = mapped_column(String(120), default="")
    base_url: Mapped[str] = mapped_column(String(255), default="")
    budget_limit_usd: Mapped[float] = mapped_column(Float, default=10.0)
    total_spend_usd: Mapped[float] = mapped_column(Float, default=0.0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class QualityReview(Base):
    __tablename__ = "quality_reviews"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    overall_score: Mapped[int] = mapped_column(Integer, default=85)
    summary: Mapped[str] = mapped_column(Text, default="")
    metrics_json: Mapped[dict] = mapped_column(JSON, default=dict)
    issues_json: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    project: Mapped["Project"] = relationship(back_populates="quality_reviews")


class KnowledgeNote(Base):
    __tablename__ = "knowledge_notes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    category: Mapped[str] = mapped_column(String(80), index=True)
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str] = mapped_column(Text)
    tags: Mapped[list] = mapped_column(JSON, default=list)
    is_user_note: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ExportRecord(Base):
    __tablename__ = "exports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    export_format: Mapped[str] = mapped_column(String(40))
    preset: Mapped[str] = mapped_column(String(80), default="youtube_16_9")
    filename: Mapped[str] = mapped_column(String(255))
    storage_path: Mapped[str] = mapped_column(String(500))
    download_url: Mapped[str] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(30), default="completed")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    project: Mapped["Project"] = relationship(back_populates="exports")


class ProjectHistory(Base):
    __tablename__ = "project_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    action: Mapped[str] = mapped_column(String(120))
    actor: Mapped[str] = mapped_column(String(80), default="AI Director")
    details: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    project: Mapped["Project"] = relationship(back_populates="history")
