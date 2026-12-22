"use client";
import { useState } from "react";
import { Music, Plus, Trash2, Volume2 } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, Field, Modal, Select, Slider, Toggle, ViewHeader } from "@/components/ui";

export function SoundStudio() {
  const s = useStudio();
  const p = s.project!;
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: "sfx", name: "", start_time: 0, duration: 2, volume: 0.85, fade_in: 0.1, fade_out: 0.2, ducking: false, notes: "" });

  const total = Math.max(10, p.shots.reduce((a, sh) => a + sh.duration, 0));

  const add = async () => {
    if (!form.name.trim()) return;
    await s.mutate("Adding audio cue", () => api.post<Project>(`/api/projects/${p.id}/audio-cues`, form), "Audio cue added");
    setOpen(false);
    setForm({ category: "sfx", name: "", start_time: 0, duration: 2, volume: 0.85, fade_in: 0.1, fade_out: 0.2, ducking: false, notes: "" });
  };

  const previewTone = (category: string) => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = category === "impact" ? "sine" : category === "music" ? "triangle" : "sawtooth";
      osc.frequency.setValueAtTime(category === "impact" ? 75 : category === "music" ? 220 : 440, ctx.currentTime);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.45);
    } catch {}
  };

  return (
    <div>
      <ViewHeader title="Sound Design Studio" subtitle="Voice-over, licensed/user music, ambience, risers, whooshes, impacts and intentional silence." icon={<Music className="w-5 h-5" />}
        actions={<button className="btn-primary" onClick={() => setOpen(true)}><Plus className="w-3.5 h-3.5" />Add sound cue</button>} />
      <div className="p-5 space-y-5 max-w-6xl">
        <div className="panel p-4 space-y-2">
          <div className="flex justify-between items-center"><span className="section-title">Audio cue timeline & waveform preview</span><span className="text-[11px] font-mono text-slate-500">0.0s – {total.toFixed(1)}s</span></div>
          <div className="space-y-2 pt-2">
            {p.audio_cues.map((c) => {
              const left = Math.min(95, (c.start_time / total) * 100);
              const width = Math.max(6, Math.min(100 - left, (c.duration / total) * 100));
              const tone = c.category === "music" ? "bg-blue-600/40 border-blue-500" : c.category === "impact" ? "bg-rose-600/40 border-rose-500" : c.category === "ambience" ? "bg-emerald-600/35 border-emerald-500" : "bg-violet-600/40 border-violet-500";
              return (
                <div key={c.id} className="grid grid-cols-[180px_1fr_auto] gap-3 items-center">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">{c.name}</div>
                    <div className="text-[10px] text-slate-500">{c.category} · vol {Math.round(c.volume * 100)}%{c.ducking ? " · ducking" : ""}</div>
                  </div>
                  <div className="h-9 bg-studio-canvas rounded border border-studio-border relative overflow-hidden">
                    <div className={`absolute top-1 bottom-1 rounded border px-2 flex items-center gap-1 overflow-hidden ${tone}`} style={{ left: `${left}%`, width: `${width}%` }}>
                      <div className="flex items-end gap-0.5 h-4 opacity-75">
                        {[35, 70, 50, 95, 60, 80, 40, 85, 55, 65, 90, 45].map((h, i) => <span key={i} className="w-0.5 bg-white/80 rounded" style={{ height: `${h}%` }} />)}
                      </div>
                      <span className="text-[10px] text-white truncate ml-1">{c.start_time}s ({c.duration}s)</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button className="btn h-7 w-7 px-0" title="Preview cue synth" onClick={() => previewTone(c.category)}><Volume2 className="w-3.5 h-3.5" /></button>
                    <button className="btn-danger h-7 w-7 px-0" onClick={() => s.mutate("Deleting cue", () => api.del<Project>(`/api/audio-cues/${c.id}`), "Cue removed")}><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              );
            })}
            {!p.audio_cues.length && <div className="text-xs text-slate-500 py-4 text-center">No audio cues yet. Add one or direct the project.</div>}
          </div>
        </div>

        <div className="panel p-4">
          <div className="section-title mb-2">Shot-synced sound design cues</div>
          <div className="divide-y divide-studio-border">
            {p.shots.map((sh) => (
              <div key={sh.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2"><Badge tone="violet">S{sh.shot_number}</Badge><span className="text-slate-300">{sh.sound}</span></div>
                <span className="font-mono text-[11px] text-slate-500">{sh.start_time}s</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add sound cue">
        <div className="space-y-3">
          <Field label="Category"><Select value={form.category} options={["voice_over", "music", "sfx", "ambience", "transition", "impact"]} onChange={(v) => setForm({ ...form, category: v })} /></Field>
          <Field label="Cue name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Sub-bass impact drop" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start time (s)"><input type="number" step={0.1} className="input" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: parseFloat(e.target.value) || 0 })} /></Field>
            <Field label="Duration (s)"><input type="number" step={0.1} className="input" value={form.duration} onChange={(e) => setForm({ ...form, duration: parseFloat(e.target.value) || 1 })} /></Field>
          </div>
          <Slider label="Volume" value={Math.round(form.volume * 100)} suffix="%" onChange={(v) => setForm({ ...form, volume: v / 100 })} />
          <Toggle label="Enable audio ducking under voice-over" checked={form.ducking} onChange={(v) => setForm({ ...form, ducking: v })} />
          <Field label="Notes"><input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 pt-2"><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn-primary" onClick={add}>Add cue</button></div>
        </div>
      </Modal>
    </div>
  );
}
