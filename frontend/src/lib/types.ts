export interface CameraKeyframe {
  time: number;
  position: [number, number, number];
  target: [number, number, number];
  focal_length_mm: number;
}

export interface Camera3D {
  preset: string;
  focal_length_mm: number;
  fov_deg: number;
  aperture_f: number;
  focus_distance_m: number;
  target: [number, number, number];
  keyframes: CameraKeyframe[];
}

export interface ActionBeat {
  step: number;
  beat: string;
  start_offset: number;
  duration: number;
  pose: string;
  weight_distribution: string;
  motion_arc: string;
  speed_curve: string;
  camera_sync: string;
  secondary_motion: string;
  vfx_cue: string;
  sound_cue: string;
}

export interface Shot {
  id: string;
  project_id: string;
  order_index: number;
  shot_number: string;
  scene_number: number;
  title: string;
  purpose: string;
  description: string;
  start_time: number;
  duration: number;
  shot_size: string;
  camera_angle: string;
  lens: string;
  camera_movement: string;
  composition: string;
  camera_rationale: Record<string, string>;
  character_action: string;
  action_beats_json: ActionBeat[];
  lighting: string;
  mood: string;
  color_palette: string[];
  animation_direction: string;
  vfx: string;
  sound: string;
  transition: string;
  continuity_notes: string;
  thumbnail_url: string;
  start_frame_url: string;
  end_frame_url: string;
  prompts_json: Record<string, string>;
  camera_3d_json: Camera3D;
  annotations_json: { id: string; text: string; x?: number; y?: number; created_at?: string }[];
  approval_status: "pending" | "approved" | "rejected";
  is_locked: boolean;
  version: number;
}

export interface Strategy {
  id: string;
  approach_type: string;
  is_selected: boolean;
  label: string;
  summary: string;
  [key: string]: any;
}

export interface TimelineClip {
  id: string;
  track_id: string;
  shot_id: string | null;
  label: string;
  clip_type: string;
  start_time: number;
  duration: number;
  trim_in: number;
  trim_out: number;
  speed: number;
  transition_in: string;
  transition_out: string;
  properties_json: Record<string, any>;
  color: string;
}

export interface TimelineTrack {
  id: string;
  name: string;
  track_type: string;
  order_index: number;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  clips: TimelineClip[];
}

export interface AudioCue {
  id: string;
  category: string;
  name: string;
  start_time: number;
  duration: number;
  volume: number;
  fade_in: number;
  fade_out: number;
  ducking: boolean;
  notes: string;
}

export interface ReviewIssue {
  id: string;
  shot_number: string;
  timestamp: string;
  severity: "low" | "medium" | "high";
  category: string;
  explanation: string;
  recommended_fix: string;
  fix_patch: Record<string, any>;
  status: string;
}

export interface QualityReview {
  id: string;
  overall_score: number;
  summary: string;
  metrics: Record<string, number>;
  issues: ReviewIssue[];
  created_at: string;
}

export interface Job {
  id: string;
  job_type: string;
  provider: string;
  status: string;
  progress: number;
  estimated_cost_usd: number;
  tokens_used: number;
  is_demo: boolean;
  logs: { t: number; msg: string }[];
  result: Record<string, any>;
  created_at: string;
}

export interface BibleAsset {
  id: string;
  category: "character" | "environment" | "object" | "style";
  name: string;
  description: string;
  attributes_json: Record<string, any>;
  reference_images: string[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  tagline: string;
  prompt: string;
  production_mode: string;
  status: string;
  is_demo_output: boolean;
  shot_count: number;
  duration_seconds: number;
  thumbnail_url: string;
  updated_at: string;
}

export interface Project extends ProjectSummary {
  script_text: string;
  settings: Record<string, any>;
  spiderverse_settings: Record<string, any>;
  lighting_color: Record<string, any>;
  retention_plan: Record<string, any>;
  script_plan: Record<string, any>;
  virtual_scene: Record<string, any>;
  motion_graphics: { active_preset?: string; layers?: any[] };
  strategies: Strategy[];
  scenes: any[];
  shots: Shot[];
  visual_bible: BibleAsset[];
  assets: any[];
  reference_analyses: { id: string; filename: string; duration_seconds: number; analysis: any }[];
  timeline_tracks: TimelineTrack[];
  audio_cues: AudioCue[];
  quality_reviews: QualityReview[];
  generation_jobs: Job[];
  exports: any[];
  history: { id: string; action: string; actor: string; details: string; created_at: string }[];
}

export interface StylePreset {
  id: string;
  slug: string;
  name: string;
  category: string;
  is_builtin: boolean;
  config: Record<string, any>;
}

export interface Library {
  production_modes: { id: string; code: string; name: string; description: string }[];
  shot_sizes: string[];
  camera_angles: string[];
  camera_movements: string[];
  lenses: { focal: string; fov: number; effect: string }[];
  compositions: string[];
  lighting_presets: any[];
  action_beats: string[];
  transitions: string[];
  spiderverse_defaults: Record<string, any>;
  prompt_targets: { id: string; name: string; type: string; supports_negative: boolean; supports_start_end: boolean; max_duration_s: number }[];
}
