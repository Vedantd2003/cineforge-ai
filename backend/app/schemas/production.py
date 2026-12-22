from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field


class ProjectSettingsSchema(BaseModel):
    duration_seconds: int = 30
    aspect_ratio: str = "16:9"
    target_platform: str = "YouTube 16:9"
    visual_style: str = "spider-verse-comic"
    audience: str = "General cinematic audience"
    genre: str = "Sci-Fi Action"
    language: str = "English"
    narration_language: str = "English"
    subtitle_language: str = "English"
    emotional_tone: str = "Awe to exhilarating triumph"
    motion_intensity: int = Field(default=75, ge=0, le=100)
    camera_intensity: int = Field(default=70, ge=0, le=100)
    editing_pace: str = "Dynamic cinematic"
    realism_level: str = "Stylized Graphic Novel"
    budget_tier: str = "Indie / Virtual Production"
    preferred_model: str = "demo"
    shot_count: int = Field(default=6, ge=2, le=24)
    reference_strength: int = Field(default=65, ge=0, le=100)


class ProjectCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    prompt: str = ""
    script_text: str = ""
    production_mode: str = "ai_cinematic_director"
    settings: ProjectSettingsSchema = Field(default_factory=ProjectSettingsSchema)


class ProjectUpdateRequest(BaseModel):
    name: str | None = None
    tagline: str | None = None
    prompt: str | None = None
    script_text: str | None = None
    production_mode: str | None = None
    settings: dict[str, Any] | None = None
    spiderverse_settings: dict[str, Any] | None = None
    lighting_color_json: dict[str, Any] | None = None
    retention_plan_json: dict[str, Any] | None = None
    script_plan_json: dict[str, Any] | None = None
    virtual_scene_json: dict[str, Any] | None = None
    motion_graphics_json: dict[str, Any] | None = None


class DirectProjectRequest(BaseModel):
    prompt: str | None = None
    script_text: str | None = None
    production_mode: str | None = None
    provider: str = "demo"
    generate_alternatives: bool = True
    settings: dict[str, Any] | None = None


class AssistantCommandRequest(BaseModel):
    command: str
    shot_id: str | None = None
    provider: str = "demo"


class ShotCreateRequest(BaseModel):
    scene_number: int = 1
    title: str = "New Shot"
    purpose: str = "Advance narrative beat"
    description: str = ""
    duration: float = 3.0
    shot_size: str = "Medium shot"
    camera_angle: str = "Eye-level"
    lens: str = "35mm"
    camera_movement: str = "Slow push-in"
    composition: str = "Rule of thirds"
    character_action: str = ""
    lighting: str = "Cinematic natural key with subtle rim"
    mood: str = "Focused"
    color_palette: list[str] = Field(default_factory=lambda: ["#1E1B4B", "#3B82F6", "#F59E0B"])
    animation_direction: str = ""
    vfx: str = ""
    sound: str = ""
    transition: str = "Hard cut"


class ShotUpdateRequest(BaseModel):
    title: str | None = None
    purpose: str | None = None
    description: str | None = None
    duration: float | None = None
    shot_size: str | None = None
    camera_angle: str | None = None
    lens: str | None = None
    camera_movement: str | None = None
    composition: str | None = None
    camera_rationale: dict[str, Any] | None = None
    character_action: str | None = None
    action_beats_json: list[dict[str, Any]] | None = None
    lighting: str | None = None
    mood: str | None = None
    color_palette: list[str] | None = None
    animation_direction: str | None = None
    vfx: str | None = None
    sound: str | None = None
    transition: str | None = None
    continuity_notes: str | None = None
    prompts_json: dict[str, Any] | None = None
    camera_3d_json: dict[str, Any] | None = None
    annotations_json: list[dict[str, Any]] | None = None
    approval_status: str | None = None
    is_locked: bool | None = None
    change_note: str | None = None


class ShotReorderRequest(BaseModel):
    shot_ids: list[str]


class ShotRegenerateRequest(BaseModel):
    mode: str = "full"  # full, image_only, prompt_only, alt_angle
    instruction: str = ""
    provider: str = "demo"


class VisualBibleCreateRequest(BaseModel):
    category: str  # character, environment, object, style
    name: str
    description: str = ""
    attributes_json: dict[str, Any] = Field(default_factory=dict)
    reference_images: list[str] = Field(default_factory=list)


class VisualStyleCreateRequest(BaseModel):
    name: str
    category: str = "Custom"
    config_json: dict[str, Any] = Field(default_factory=dict)


class ReferenceApplyRequest(BaseModel):
    analysis_id: str
    shot_index: int = 0
    techniques: list[str] = Field(default_factory=list)  # camera_movement, lighting, transition, animation_rhythm, color_palette, composition, editing


class TimelineClipUpdateRequest(BaseModel):
    label: str | None = None
    start_time: float | None = None
    duration: float | None = None
    trim_in: float | None = None
    trim_out: float | None = None
    speed: float | None = None
    transition_in: str | None = None
    transition_out: str | None = None
    properties_json: dict[str, Any] | None = None


class TimelineClipCreateRequest(BaseModel):
    track_id: str
    label: str
    clip_type: str = "video"
    start_time: float = 0.0
    duration: float = 3.0
    color: str = "#8B5CF6"
    properties_json: dict[str, Any] = Field(default_factory=dict)


class AudioCueCreateRequest(BaseModel):
    category: str = "sfx"
    name: str
    start_time: float = 0.0
    duration: float = 2.0
    volume: float = 0.8
    fade_in: float = 0.1
    fade_out: float = 0.2
    ducking: bool = False
    notes: str = ""


class ExportRequest(BaseModel):
    export_format: str = "pdf_storyboard"  # mp4, webm, pdf_storyboard, pdf_brief, csv_shotlist, json_project, txt_prompts, srt, vtt, json_camera
    preset: str = "youtube_16_9"
    resolution: str = "1280x720"
    fps: int = 24
    include_subtitles: bool = True
    include_logo: bool = False


class ProviderConfigUpdateRequest(BaseModel):
    enabled: bool = True
    api_key: str | None = None
    default_model: str = ""
    base_url: str = ""
    budget_limit_usd: float = 10.0


class KnowledgeNoteCreateRequest(BaseModel):
    category: str
    title: str
    content: str
    tags: list[str] = Field(default_factory=list)


class AuthRegisterRequest(BaseModel):
    email: str
    name: str = "Director"
    password: str = Field(min_length=6)


class AuthLoginRequest(BaseModel):
    email: str
    password: str


class ApplyFixRequest(BaseModel):
    review_id: str
    issue_index: int


class ProjectSummaryOut(BaseModel):
    id: str
    name: str
    tagline: str
    prompt: str
    production_mode: str
    status: str
    is_demo_output: bool
    shot_count: int
    duration_seconds: float
    updated_at: datetime
