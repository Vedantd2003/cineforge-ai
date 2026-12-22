"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, Circle, Sparkles, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Field, Select, Slider, Spinner, ViewHeader, cn } from "@/components/ui";

const AGENTS = ["Master Director", "Story Strategist", "Audience Psychology", "Cinematographer", "Action Choreographer", "Storyboard Artist",
  "Lighting Director", "Production Designer", "Animation Director", "VFX Supervisor", "Motion Graphics", "Sound Design", "Video Editing",
  "Prompt Engineer", "Quality Control"];

const DEFAULTS = {
  duration_seconds: 30, aspect_ratio: "16:9", target_platform: "YouTube 16:9", visual_style: "spider-verse-comic", audience: "General cinematic audience",
  genre: "Sci-Fi Action", language: "English", narration_language: "English", subtitle_language: "English", emotional_tone: "Awe to exhilarating triumph",
  motion_intensity: 75, camera_intensity: 70, editing_pace: "Dynamic cinematic", realism_level: "Stylized Graphic Novel", budget_tier: "Indie / Virtual Production",
  preferred_model: "demo", shot_count: 6, reference_strength: 65,
};

export function DirectorView() {
  const s = useStudio();
  const p = s.project;
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [script, setScript] = useState("");
  const [mode, setMode] = useState("ai_cinematic_director");
  const [cfg, setCfg] = useState<Record<string, any>>(DEFAULTS);
  const [running, setRunning] = useState(false);
  const [agentIdx, setAgentIdx] = useState(-1);

  useEffect(() => {
    if (p) { setName(p.name); setPrompt(p.prompt); setScript(p.script_text); setMode(p.production_mode); setCfg({ ...DEFAULTS, ...p.settings }); }
  }, [p?.id]);

  const up = (k: string, v: any) => setCfg((c) => ({ ...c, [k]: v }));

  const direct = async (newProject: boolean) => {
    if (!prompt.trim() && !script.trim()) return s.toast("Give the director a prompt or a script.", "error");
    setRunning(true);
    setAgentIdx(0);
    const timer = setInterval(() => setAgentIdx((i) => Math.min(AGENTS.length - 1, i + 1)), 220);
    try {
      let id = p?.id;
      if (newProject || !id) {
        const created = await api.post<Project>("/api/projects", { name: name || prompt.slice(0, 50) || "Untitled Production", prompt, script_text: script, production_mode: mode, settings: cfg });
        id = created.id;
        await s.openProject(id);
      }
      const res = await api.post<Project>(`/api/projects/${id}/direct`, { prompt, script_text: script, production_mode: mode, provider: s.provider, settings: cfg });
      s.setProject(res);
      s.refreshProjects();
      setAgentIdx(AGENTS.length);
      s.toast(res.is_demo_output ? "Production directed in Demo Mode (local director engine)." : "Production directed by live AI provider.", "success");
      setTimeout(() => s.setView("strategy"), 500);
    } catch (e: any) {
      s.toast(e.message, "error");
    } finally {
      clearInterval(timer);
      setRunning(false);
    }
  };

  const loadScriptFile = async (f: File) => setScript(await f.text());

  return (
    <div>
      <ViewHeader title="AI Cinematic Director" subtitle="Master Director + 14 specialist agents working from one shared project context." icon={<Sparkles className="w-5 h-5" />}
        actions={<>
          {p && <button className="btn" disabled={running} onClick={() => direct(false)}>Re-direct current project</button>}
          <button className="btn-primary" disabled={running} onClick={() => direct(!p)}>{running ? <Spinner /> : <Sparkles className="w-3.5 h-3.5" />} {p ? "Direct as new project" : "Direct production"}</button>
        </>} />
      <div className="p-5 grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 max-w-7xl">
        <div className="space-y-4">
          <div className="panel p-4 space-y-3">
            <Field label="Project name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Untitled Production" /></Field>
            <Field label="Creative prompt"><textarea className="textarea" rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="A young superhero discovers he can control time in a crowded city…" /></Field>
            <Field label="Screenplay / script / voice-over text (optional)" hint="Upload .txt, .srt or .vtt — subtitle timing text is extracted. Narration drives sentence-level visual planning.">
              <textarea className="textarea font-mono" rows={4} value={script} onChange={(e) => setScript(e.target.value)} placeholder="Paste your script or narration…" />
            </Field>
            <label className="btn w-fit cursor-pointer"><Upload className="w-3.5 h-3.5" /> Load script file
              <input type="file" accept=".txt,.srt,.vtt,.md" className="hidden" onChange={(e) => e.target.files?.[0] && loadScriptFile(e.target.files[0])} />
            </label>
          </div>

          <div className="panel p-4">
            <div className="section-title mb-3">Production mode</div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
              {s.library?.production_modes.map((m) => (
                <button key={m.id} onClick={() => setMode(m.id)} className={cn("text-left p-2.5 rounded-md border transition-colors", mode === m.id ? "border-violet-500 bg-violet-950/40" : "border-studio-border hover:border-slate-600 bg-studio-canvas")}>
                  <div className="text-xs font-medium text-white"><span className="text-violet-400 font-mono mr-1">{m.code}</span>{m.name}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5 leading-snug">{m.description}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="panel p-4">
            <div className="section-title mb-3">Project settings <span className="normal-case tracking-normal text-slate-600">— intelligent defaults, all optional</span></div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Field label="Duration (s)"><input type="number" min={8} max={600} className="input" value={cfg.duration_seconds} onChange={(e) => up("duration_seconds", parseInt(e.target.value) || 30)} /></Field>
              <Field label="Number of shots"><input type="number" min={4} max={12} className="input" value={cfg.shot_count} onChange={(e) => up("shot_count", parseInt(e.target.value) || 6)} /></Field>
              <Field label="Aspect ratio"><Select value={cfg.aspect_ratio} options={["16:9", "9:16", "1:1", "2.39:1", "4:5"]} onChange={(v) => up("aspect_ratio", v)} /></Field>
              <Field label="Target platform"><Select value={cfg.target_platform} options={["YouTube 16:9", "Instagram Reels", "YouTube Shorts", "TikTok", "Advertisement", "Educational", "Cinema"]} onChange={(v) => up("target_platform", v)} /></Field>
              <Field label="Visual style"><Select value={cfg.visual_style} options={s.styles.map((x) => x.slug)} onChange={(v) => up("visual_style", v)} /></Field>
              <Field label="Genre"><input className="input" value={cfg.genre} onChange={(e) => up("genre", e.target.value)} /></Field>
              <Field label="Audience"><input className="input" value={cfg.audience} onChange={(e) => up("audience", e.target.value)} /></Field>
              <Field label="Emotional tone"><input className="input" value={cfg.emotional_tone} onChange={(e) => up("emotional_tone", e.target.value)} /></Field>
              <Field label="Language"><Select value={cfg.language} options={["English", "Hindi", "Marathi", "Spanish", "French", "Japanese"]} onChange={(v) => up("language", v)} /></Field>
              <Field label="Narration language"><Select value={cfg.narration_language} options={["English", "Hindi", "Marathi", "Spanish", "French", "Japanese"]} onChange={(v) => up("narration_language", v)} /></Field>
              <Field label="Editing pace"><Select value={cfg.editing_pace} options={["Contemplative", "Measured", "Dynamic cinematic", "Rapid social-first"]} onChange={(v) => up("editing_pace", v)} /></Field>
              <Field label="Realism"><Select value={cfg.realism_level} options={["Photoreal", "Stylized Graphic Novel", "Painterly", "Animated", "Abstract"]} onChange={(v) => up("realism_level", v)} /></Field>
            </div>
            <div className="grid grid-cols-3 gap-4 mt-4">
              <Slider label="Motion intensity" value={cfg.motion_intensity} onChange={(v) => up("motion_intensity", v)} />
              <Slider label="Camera intensity" value={cfg.camera_intensity} onChange={(v) => up("camera_intensity", v)} />
              <Slider label="Reference strength" value={cfg.reference_strength} onChange={(v) => up("reference_strength", v)} />
            </div>
          </div>
        </div>

        <aside className="panel p-4 h-fit sticky top-20">
          <div className="section-title mb-3">Agent pipeline</div>
          <ol className="space-y-1.5">
            {AGENTS.map((a, i) => {
              const done = agentIdx > i || (!running && !!p?.shots.length && agentIdx === -1);
              const active = running && agentIdx === i;
              return (
                <li key={a} className={cn("flex items-center gap-2 text-xs", done ? "text-slate-300" : active ? "text-violet-300" : "text-slate-600")}>
                  {active ? <Spinner className="text-violet-400" /> : done ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Circle className="w-3.5 h-3.5" />}
                  {a} Agent
                </li>
              );
            })}
          </ol>
          <p className="text-[10px] text-slate-500 mt-4 leading-relaxed">
            Provider: <b className="text-slate-300">{s.provider}</b>. {s.provider === "demo" ? "Demo Mode uses the local rule-based director engine — outputs are labelled DEMO." : "Live provider enriches the creative core; falls back to Demo Mode on error and labels output accordingly."} Locked shots are always preserved when re-directing.
          </p>
        </aside>
      </div>
    </div>
  );
}
