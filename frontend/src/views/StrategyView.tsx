"use client";
import { useState } from "react";
import { Check, Pencil, Target } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, EmptyState, ViewHeader, cn } from "@/components/ui";

const KEYS = ["creative_vision", "core_concept", "story_objective", "target_audience", "emotional_objective", "narrative_structure",
  "visual_storytelling_approach", "cinematic_language", "color_philosophy", "lighting_philosophy", "camera_philosophy",
  "animation_philosophy", "editing_philosophy", "sound_philosophy", "hook_strategy", "retention_strategy", "climax", "final_payoff"];

export function StrategyView() {
  const { project, mutate, setView } = useStudio();
  const [editing, setEditing] = useState<string | null>(null);
  const [val, setVal] = useState("");
  if (!project) return null;
  if (!project.strategies.length)
    return <EmptyState icon={<Target className="w-6 h-6" />} title="No creative strategy yet" body="Run the AI Director to generate a strategy document with three alternative creative approaches."
      action={<button className="btn-primary" onClick={() => setView("director")}>Open AI Director</button>} />;

  const selected = project.strategies.find((s) => s.is_selected) ?? project.strategies[0];
  const save = (key: string) => mutate("Saving strategy", () => api.patch<Project>(`/api/projects/${project.id}/strategies/${selected.id}`, { [key]: val }), "Strategy updated").then(() => setEditing(null));

  return (
    <div>
      <ViewHeader title="Creative Strategy" subtitle="Story first, effects second — the strategy all agents follow." icon={<Target className="w-5 h-5" />}
        actions={<button className="btn-primary" onClick={() => setView("storyboard")}>Continue to storyboard →</button>} />
      <div className="p-5 space-y-5 max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {project.strategies.map((st) => (
            <button key={st.id} onClick={() => mutate("Selecting approach", () => api.post<Project>(`/api/projects/${project.id}/strategies/${st.id}/select`), `Selected: ${st.label}`)}
              className={cn("text-left panel p-4 transition-colors", st.is_selected ? "border-violet-500 bg-violet-950/30" : "hover:border-slate-600")}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">{st.label}</span>
                {st.is_selected && <Badge tone="violet"><Check className="w-3 h-3" />Selected</Badge>}
              </div>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">{st.summary}</p>
              <p className="text-[11px] text-slate-500 mt-2 italic">{st.creative_vision}</p>
            </button>
          ))}
        </div>

        <div className="panel divide-y divide-studio-border">
          {KEYS.filter((k) => selected[k]).map((k, i) => (
            <div key={k} className="p-4 grid grid-cols-[200px_1fr_auto] gap-4 items-start">
              <div className="text-[11px] uppercase tracking-wider text-violet-300 font-semibold"><span className="text-slate-600 mr-1.5">{String(i + 1).padStart(2, "0")}</span>{k.replace(/_/g, " ")}</div>
              {editing === k ? (
                <div className="space-y-2">
                  <textarea className="textarea" rows={3} value={val} onChange={(e) => setVal(e.target.value)} autoFocus />
                  <div className="flex gap-1.5"><button className="btn-primary h-7" onClick={() => save(k)}>Save</button><button className="btn h-7" onClick={() => setEditing(null)}>Cancel</button></div>
                </div>
              ) : (
                <p className="text-xs text-slate-300 leading-relaxed">{selected[k]}</p>
              )}
              {editing !== k && <button className="btn-ghost h-7 w-7 px-0" aria-label={`Edit ${k}`} onClick={() => { setEditing(k); setVal(selected[k]); }}><Pencil className="w-3.5 h-3.5" /></button>}
            </div>
          ))}
        </div>

        {project.scenes.length > 0 && (
          <div>
            <h3 className="section-title mb-2">Scene breakdown</h3>
            <div className="grid md:grid-cols-2 gap-3">
              {project.scenes.map((sc) => (
                <div key={sc.id} className="panel p-4">
                  <div className="text-sm font-medium text-white">{sc.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{sc.location} · {sc.time_of_day} · {sc.emotional_beat}</div>
                  <p className="text-xs text-slate-400 mt-2">{sc.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
