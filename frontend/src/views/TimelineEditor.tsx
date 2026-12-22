"use client";
import { useEffect, useRef, useState } from "react";
import { Copy, Film, Lock, Pause, Play, RefreshCw, Scissors, Trash2, VolumeX } from "lucide-react";
import { api, fmtTime } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project, TimelineClip } from "@/lib/types";
import { Badge, Field, Select, Slider, ViewHeader, cn } from "@/components/ui";

export function TimelineEditor() {
  const s = useStudio();
  const p = s.project!;
  const [zoom, setZoom] = useState(42); // px per second
  const [playing, setPlaying] = useState(false);
  const [selectedClip, setSelectedClip] = useState<TimelineClip | null>(null);
  const raf = useRef<number | null>(null);

  const total = Math.max(10, p.shots.reduce((a, sh) => a + sh.duration, 0));

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const next = useStudio.getState().playhead + dt;
      useStudio.getState().setPlayhead(next > total ? 0 : next);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [playing, total]);

  const activeShot = p.shots.find((sh) => s.playhead >= sh.start_time && s.playhead < sh.start_time + sh.duration) ?? p.shots[0];
  const activeSub = (p.script_plan?.beats || []).find((b: any) => s.playhead >= b.start_time && s.playhead < b.start_time + b.duration);

  const split = () => selectedClip && s.mutate("Splitting clip", () => api.post<Project>(`/api/timeline/clips/${selectedClip.id}/split`, { at: s.playhead }), "Clip split at playhead");
  const dup = () => selectedClip && s.mutate("Duplicating clip", () => api.post<Project>(`/api/timeline/clips/${selectedClip.id}/duplicate`), "Clip duplicated");
  const del = (ripple: boolean) => selectedClip && s.mutate("Deleting clip", () => api.del<Project>(`/api/timeline/clips/${selectedClip.id}?ripple=${ripple}`), ripple ? "Ripple deleted" : "Clip deleted").then(() => setSelectedClip(null));
  const rebuild = () => s.mutate("Auto-Edit: rebuilding timeline from shots & audio", () => api.post<Project>(`/api/projects/${p.id}/timeline/rebuild`), "Timeline auto-synced");

  return (
    <div className="h-full flex flex-col">
      <ViewHeader title="Professional NLE Timeline Editor" subtitle="Non-destructive multi-track video, graphics, VFX, text, subtitle & audio editor with AI Auto-Edit sync." icon={<Film className="w-5 h-5" />}
        actions={<>
          <button className="btn" onClick={rebuild}><RefreshCw className="w-3.5 h-3.5" />Auto-Edit Sync</button>
          <button className="btn-primary" onClick={() => s.setView("export")}>Render & Export</button>
        </>} />
      <div className="p-4 flex-1 flex flex-col gap-3 min-h-0">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-3">
          <div className="panel bg-studio-canvas p-3 flex flex-col items-center justify-center relative">
            <div className="aspect-video w-full max-w-[540px] bg-black rounded overflow-hidden relative border border-studio-border">
              {activeShot?.thumbnail_url && <img src={activeShot.thumbnail_url} alt="" className="w-full h-full object-cover" />}
              <span className="absolute top-2 left-2 chip bg-black/80 text-white font-mono">S{activeShot?.shot_number} · {fmtTime(s.playhead)}</span>
              {activeSub && <div className="absolute bottom-3 left-4 right-4 text-center"><span className="bg-black/80 text-white text-xs px-3 py-1 rounded">{activeSub.sentence}</span></div>}
            </div>
            <div className="flex items-center gap-2 mt-2.5">
              <button className="btn-primary h-7" onClick={() => setPlaying((v) => !v)}>{playing ? <><Pause className="w-3.5 h-3.5" />Pause</> : <><Play className="w-3.5 h-3.5" />Play</>}</button>
              <button className="btn h-7" disabled={!selectedClip} onClick={split}><Scissors className="w-3.5 h-3.5" />Split</button>
              <button className="btn h-7" disabled={!selectedClip} onClick={dup}><Copy className="w-3.5 h-3.5" />Duplicate</button>
              <button className="btn-danger h-7" disabled={!selectedClip} onClick={() => del(true)}><Trash2 className="w-3.5 h-3.5" />Ripple Delete</button>
              <div className="w-32 ml-2"><Slider label="Zoom" value={zoom} min={20} max={100} onChange={setZoom} suffix="px/s" /></div>
            </div>
          </div>

          <div className="panel p-3 space-y-2.5 overflow-y-auto">
            <div className="section-title">Clip inspector</div>
            {!selectedClip ? <p className="text-xs text-slate-500">Click any clip on the timeline to trim, adjust speed, or change transitions.</p> : (
              <>
                <div className="text-xs font-semibold text-white">{selectedClip.label}</div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Start (s)"><input type="number" step={0.1} className="input" defaultValue={selectedClip.start_time}
                    onBlur={(e) => s.mutate("Moving clip", () => api.patch<Project>(`/api/timeline/clips/${selectedClip.id}`, { start_time: parseFloat(e.target.value) || 0 }))} /></Field>
                  <Field label="Duration (s)"><input type="number" step={0.1} min={0.2} className="input" defaultValue={selectedClip.duration}
                    onBlur={(e) => s.mutate("Trimming clip", () => api.patch<Project>(`/api/timeline/clips/${selectedClip.id}`, { duration: parseFloat(e.target.value) || 1 }))} /></Field>
                </div>
                <Field label="Speed"><input type="number" step={0.1} min={0.25} max={4} className="input" defaultValue={selectedClip.speed}
                  onBlur={(e) => s.mutate("Updating speed", () => api.patch<Project>(`/api/timeline/clips/${selectedClip.id}`, { speed: parseFloat(e.target.value) || 1 }))} /></Field>
                <Field label="Transition out"><Select value={selectedClip.transition_out} options={s.library?.transitions ?? ["Hard cut"]}
                  onChange={(v) => s.mutate("Setting transition", () => api.patch<Project>(`/api/timeline/clips/${selectedClip.id}`, { transition_out: v }))} /></Field>
              </>
            )}
          </div>
        </div>

        <div className="panel flex-1 overflow-auto min-h-[220px]">
          <div style={{ minWidth: `${Math.max(760, total * zoom + 200)}px` }}>
            <div className="flex border-b border-studio-border sticky top-0 bg-studio-panel z-10">
              <div className="w-44 shrink-0 px-3 py-1.5 text-[10px] font-mono text-slate-500 border-r border-studio-border">TRACKS ({p.timeline_tracks.length})</div>
              <div className="flex-1 relative h-7 cursor-pointer" onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                s.setPlayhead((e.clientX - r.left) / zoom);
              }}>
                {Array.from({ length: Math.ceil(total) + 2 }).map((_, i) => (
                  <span key={i} className="absolute top-1 text-[9px] font-mono text-slate-500 border-l border-studio-border pl-1 h-5" style={{ left: `${i * zoom}px` }}>{i}s</span>
                ))}
              </div>
            </div>

            {p.timeline_tracks.map((tr) => (
              <div key={tr.id} className="flex border-b border-studio-border h-10">
                <div className="w-44 shrink-0 px-2 flex items-center justify-between border-r border-studio-border bg-studio-panel">
                  <span className="text-[11px] text-slate-300 truncate">{tr.name}</span>
                  <div className="flex gap-0.5">
                    <button title="Mute" className={cn("p-1 rounded", tr.muted ? "text-rose-400" : "text-slate-600")} onClick={() => s.mutate("Track mute", () => api.patch<Project>(`/api/timeline/tracks/${tr.id}`, { muted: !tr.muted }))}><VolumeX className="w-3 h-3" /></button>
                    <button title="Lock" className={cn("p-1 rounded", tr.locked ? "text-amber-400" : "text-slate-600")} onClick={() => s.mutate("Track lock", () => api.patch<Project>(`/api/timeline/tracks/${tr.id}`, { locked: !tr.locked }))}><Lock className="w-3 h-3" /></button>
                  </div>
                </div>
                <div className="flex-1 relative bg-studio-canvas/70">
                  {tr.clips.map((c) => (
                    <button key={c.id} onClick={() => { setSelectedClip(c); if (c.shot_id) s.selectShot(c.shot_id); }}
                      className={cn("absolute top-1 bottom-1 rounded px-2 text-left text-[10px] text-white truncate border transition-all", selectedClip?.id === c.id ? "ring-2 ring-white border-white" : "border-black/40 opacity-90 hover:opacity-100")}
                      style={{ left: `${c.start_time * zoom}px`, width: `${Math.max(24, c.duration * zoom - 2)}px`, background: c.color }}>
                      {c.label}
                    </button>
                  ))}
                  <div className="absolute top-0 bottom-0 w-px bg-rose-500 pointer-events-none" style={{ left: `${s.playhead * zoom}px` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
