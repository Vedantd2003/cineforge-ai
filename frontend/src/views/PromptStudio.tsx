"use client";
import { useState } from "react";
import { Aperture, Copy, Download, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { useSelectedShot, useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, CopyButton, EmptyState, ViewHeader, cn } from "@/components/ui";

export function PromptStudio() {
  const s = useStudio();
  const p = s.project!;
  const shot = useSelectedShot() ?? p.shots[0];
  const [target, setTarget] = useState("google_veo");

  if (!shot) return <EmptyState icon={<Aperture className="w-6 h-6" />} title="No prompts yet" body="Direct a project to generate 12 structured model-specific prompts per shot." />;

  const targetMeta = s.library?.prompt_targets.find((t) => t.id === target);
  const entries = Object.entries(shot.prompts_json || {}).filter(([k]) => targetMeta?.supports_negative || k !== "negative_prompt");
  const allText = entries.map(([k, v]) => `### ${k.replace(/_/g, " ").toUpperCase()}\n${v}`).join("\n\n");

  const regen = () => s.mutate("Regenerating prompts", () => api.post<Project>(`/api/shots/${shot.id}/regenerate`, { mode: "prompt_only", provider: s.provider }), "Prompts regenerated");

  return (
    <div>
      <ViewHeader title="AI Prompt Engineering Studio" subtitle="12 structured model-specific prompts per shot adapted to provider capabilities." icon={<Aperture className="w-5 h-5" />}
        actions={<>
          <select className="input h-8 w-52" value={shot.id} onChange={(e) => s.selectShot(e.target.value)}>
            {p.shots.map((sh) => <option key={sh.id} value={sh.id}>Shot {sh.shot_number} — {sh.title}</option>)}
          </select>
          <button className="btn" disabled={shot.is_locked} onClick={regen}><RefreshCw className="w-3.5 h-3.5" />Regenerate prompts</button>
          <button className="btn" onClick={() => { navigator.clipboard.writeText(allText); s.toast("All prompts copied", "success"); }}><Copy className="w-3.5 h-3.5" />Copy all</button>
          <button className="btn-primary" onClick={() => s.setView("export")}><Download className="w-3.5 h-3.5" />Bulk export</button>
        </>} />
      <div className="p-5 space-y-4 max-w-6xl">
        <div className="panel p-3 flex flex-wrap items-center gap-2">
          <span className="section-title mr-2">Target adapter:</span>
          {(s.library?.prompt_targets || []).map((t) => (
            <button key={t.id} onClick={() => setTarget(t.id)} className={cn("btn h-7", target === t.id && "border-violet-500 bg-violet-950/40 text-violet-200")}>{t.name}</button>
          ))}
          {targetMeta && (
            <div className="w-full pt-2 mt-1 border-t border-studio-border flex gap-2 text-[11px] text-slate-400">
              <Badge tone="blue">{targetMeta.type}</Badge>
              {targetMeta.supports_start_end && <Badge tone="emerald">Start & End Frames</Badge>}
              {targetMeta.supports_negative && <Badge tone="amber">Negative Prompt</Badge>}
              {targetMeta.max_duration_s > 0 && <Badge tone="slate">Max {targetMeta.max_duration_s}s/clip</Badge>}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {entries.map(([k, v]) => (
            <div key={k} className="panel p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-violet-300 uppercase tracking-wider">{k.replace(/_/g, " ")}</span>
                <CopyButton text={v} />
              </div>
              <textarea className="textarea font-mono text-[11px]" rows={4} defaultValue={v} disabled={shot.is_locked}
                onBlur={(e) => {
                  if (e.target.value !== v) s.mutate("Saving prompt", () => api.patch<Project>(`/api/shots/${shot.id}`, { prompts_json: { ...shot.prompts_json, [k]: e.target.value }, change_note: `Edited ${k}` }), "Prompt saved");
                }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
