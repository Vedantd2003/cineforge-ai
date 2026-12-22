"use client";
import { useState } from "react";
import { Clapperboard, Copy, Film, Plus, Sparkles, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { DemoBadge, EmptyState, ViewHeader } from "@/components/ui";

const SAMPLES = [
  "A young superhero discovers that he can control time in the middle of a crowded city. Create a 45-second Spider-Verse-inspired cinematic sequence.",
  "Create a 20-second cinematic Spider-Verse-inspired sequence of a superhero jumping between skyscrapers.",
  "A 30-second premium luxury watch advertisement revealing craftsmanship in obsidian darkness.",
  "An epic Indian mythology sequence: Arjuna draws a celestial bow at a storm-lit cliff temple.",
];

export function Dashboard() {
  const s = useStudio();
  const [prompt, setPrompt] = useState("");

  const quickStart = async (text: string) => {
    if (!text.trim()) return;
    const name = text.split(/[.!?]/)[0].slice(0, 60) || "Untitled Production";
    const created = await s.run("Creating project", () => api.post<Project>("/api/projects", { name, prompt: text }));
    if (!created) return;
    await s.openProject(created.id);
    const directed = await s.mutate("AI Director orchestrating 15 agents", () => api.post<Project>(`/api/projects/${created.id}/direct`, { provider: s.provider }), "Production directed");
    if (directed) s.setView("storyboard");
  };

  return (
    <div>
      <ViewHeader title="Dashboard" subtitle="CineForge AI — From Idea to Cinematic Production." icon={<Film className="w-5 h-5" />}
        actions={<button className="btn-primary" onClick={() => s.setView("director")}><Plus className="w-3.5 h-3.5" /> New production</button>} />
      <div className="p-5 space-y-6 max-w-7xl">
        <section className="panel p-5 bg-gradient-to-br from-violet-950/40 via-studio-panel to-blue-950/30">
          <h2 className="text-lg font-semibold text-white">What are we directing today?</h2>
          <p className="text-xs text-slate-400 mt-1">One prompt is enough. The Master Director coordinates story, camera, action, lighting, VFX, sound, editing and prompt agents into a complete production plan.</p>
          <div className="mt-4 flex gap-2">
            <textarea className="textarea flex-1" rows={2} placeholder="Describe your idea, scene or commercial…" value={prompt} onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) quickStart(prompt); }} aria-label="Production prompt" />
            <button className="btn-primary h-auto px-5" disabled={!prompt.trim() || !!s.busy} onClick={() => quickStart(prompt)}><Sparkles className="w-4 h-4" /> Direct it</button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {SAMPLES.map((x) => <button key={x} onClick={() => setPrompt(x)} className="chip bg-studio-canvas border-studio-border text-slate-400 hover:text-white max-w-[420px] truncate">{x}</button>)}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="section-title">Projects ({s.projects.length})</h3>
          </div>
          {!s.projects.length ? (
            <EmptyState icon={<Clapperboard className="w-6 h-6" />} title="No productions yet" body="Start with a single prompt above or open the AI Director for full project settings." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {s.projects.map((p) => (
                <article key={p.id} className={`panel overflow-hidden group hover:border-violet-700 transition-colors ${s.project?.id === p.id ? "border-violet-600" : ""}`}>
                  <button className="block w-full text-left" onClick={async () => { await s.openProject(p.id); s.setView(p.shot_count ? "storyboard" : "director"); }}>
                    <div className="aspect-video bg-studio-canvas relative">
                      {p.thumbnail_url ? <img src={p.thumbnail_url} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-700"><Film className="w-8 h-8" /></div>}
                      <div className="absolute top-2 left-2"><DemoBadge demo={p.is_demo_output} /></div>
                    </div>
                    <div className="p-3">
                      <div className="text-sm font-medium text-white truncate">{p.name}</div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">{p.tagline || p.prompt || "Draft"}</div>
                      <div className="text-[10px] text-slate-600 mt-2">{p.shot_count} shots · {p.duration_seconds}s · {p.status} · {new Date(p.updated_at).toLocaleDateString()}</div>
                    </div>
                  </button>
                  <div className="flex gap-1 px-3 pb-3">
                    <button className="btn h-6 text-[10px]" onClick={() => s.run("Duplicating", () => api.post(`/api/projects/${p.id}/duplicate`)).then(() => s.refreshProjects())}><Copy className="w-3 h-3" />Duplicate</button>
                    <button className="btn-danger h-6 text-[10px]" onClick={async () => {
                      if (!confirm(`Delete "${p.name}" and all its shots, assets and exports?`)) return;
                      await s.run("Deleting", () => api.del(`/api/projects/${p.id}`), "Project deleted");
                      if (s.project?.id === p.id) useStudio.setState({ project: null, selectedShotId: null });
                      s.refreshProjects();
                    }}><Trash2 className="w-3 h-3" />Delete</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
