"use client";
import { useEffect, useState } from "react";
import { Play, Plus, Save, Trash2, Wand2 } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Field, Select, Slider, Toggle, ViewHeader } from "@/components/ui";

const LAYER_TYPES = ["Kinetic Typography", "Word-by-Word Reveal", "Masked Text Reveal", "Comic Lettering", "Animated Chart", "Callout Pin", "Cinematic VFX Overlay", "2.5D Parallax"];

export function MotionGraphics() {
  const s = useStudio();
  const p = s.project!;
  const [layers, setLayers] = useState<any[]>(p.motion_graphics?.layers || []);
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => { setLayers(p.motion_graphics?.layers || []); }, [p.id]);

  const up = (idx: number, k: string, v: any) => setLayers((ls) => ls.map((l, i) => i === idx ? { ...l, [k]: v } : l));
  const add = () => setLayers((ls) => [...ls, { id: `mg-${Date.now()}`, type: "Kinetic Typography", label: "New Motion Layer", text: "IMPACT BEAT", start: 1.0, duration: 2.5, easing: "cubic-bezier(0.16, 1, 0.3, 1)", intensity: 65, enabled: true }]);
  const save = () => s.mutate("Saving motion graphics", () => api.patch<Project>(`/api/projects/${p.id}`, { motion_graphics_json: { active_preset: "custom", layers } }), "Motion graphics saved");

  const activeTitle = layers.find((l) => l.enabled && l.text)?.text || p.name;

  return (
    <div>
      <ViewHeader title="Motion Graphics & Procedural Animation Studio" subtitle="Editable typography, infographic callouts, halftone/chromatic overlays and easing curves." icon={<Wand2 className="w-5 h-5" />}
        actions={<>
          <button className="btn" onClick={() => setPreviewKey((k) => k + 1)}><Play className="w-3.5 h-3.5" />Replay preview</button>
          <button className="btn" onClick={add}><Plus className="w-3.5 h-3.5" />Add layer</button>
          <button className="btn-primary" onClick={save}><Save className="w-3.5 h-3.5" />Save layers</button>
        </>} />
      <div className="p-5 space-y-5 max-w-6xl">
        <div key={previewKey} className="panel overflow-hidden relative aspect-video max-h-[320px] bg-gradient-to-br from-[#090B10] via-[#1B1238] to-[#0B1C38] flex items-center justify-center">
          <div className="absolute inset-0 opacity-25" style={{ backgroundImage: "radial-gradient(#8B5CF6 1px, transparent 1px)", backgroundSize: "14px 14px" }} />
          <div className="relative text-center px-6 animate-pulse">
            <div className="text-[11px] font-mono uppercase tracking-[0.35em] text-cyan-300 mb-2">CINEFORGE MOTION PREVIEW</div>
            <div className="text-3xl md:text-5xl font-black tracking-tight text-white drop-shadow-[4px_0_0_rgba(236,72,153,0.7)]">{activeTitle}</div>
            <div className="mt-3 flex justify-center gap-2">
              {layers.filter((l) => l.enabled).map((l) => <span key={l.id} className="chip bg-black/70 border-violet-700 text-violet-200">{l.type} · {l.intensity}%</span>)}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {layers.map((l, i) => (
            <div key={l.id} className="panel p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-white">{l.label}</div>
                <div className="flex items-center gap-3">
                  <div className="w-28"><Toggle label="Enabled" checked={!!l.enabled} onChange={(v) => up(i, "enabled", v)} /></div>
                  <button className="btn-danger h-7 w-7 px-0" onClick={() => setLayers((ls) => ls.filter((_, idx) => idx !== i))}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <Field label="Type"><Select value={l.type} options={LAYER_TYPES} onChange={(v) => up(i, "type", v)} /></Field>
                <Field label="Display text / caption"><input className="input" value={l.text} onChange={(e) => up(i, "text", e.target.value)} /></Field>
                <Field label="Start (s)"><input type="number" step={0.1} className="input" value={l.start} onChange={(e) => up(i, "start", parseFloat(e.target.value) || 0)} /></Field>
                <Field label="Duration (s)"><input type="number" step={0.1} className="input" value={l.duration} onChange={(e) => up(i, "duration", parseFloat(e.target.value) || 1)} /></Field>
              </div>
              <Slider label="Effect intensity" value={l.intensity ?? 50} suffix="%" onChange={(v) => up(i, "intensity", v)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
