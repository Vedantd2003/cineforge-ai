"use client";
import { useState } from "react";
import { ScanSearch, Upload, Wand2 } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, EmptyState, Swatches, ViewHeader, cn } from "@/components/ui";

const TECHNIQUES = [
  ["camera_movement", "Use camera movement"],
  ["lighting", "Use lighting style"],
  ["transition", "Use transition"],
  ["animation_rhythm", "Use animation rhythm"],
  ["color_palette", "Use color palette"],
  ["composition", "Use composition"],
  ["editing", "Use editing pace"],
] as const;

export function ReferenceAnalyzer() {
  const s = useStudio();
  const p = s.project!;
  const [selectedShotIdx, setSelectedShotIdx] = useState(0);
  const [techs, setTechs] = useState<string[]>(["camera_movement", "lighting", "color_palette"]);

  const upload = async (f: File) => {
    await s.mutate("Analyzing reference video locally with FFmpeg", () => api.upload<Project>(`/api/projects/${p.id}/reference/analyze`, f), "Reference video analyzed locally");
  };

  const latest = p.reference_analyses[p.reference_analyses.length - 1];
  const toggleTech = (k: string) => setTechs((t) => t.includes(k) ? t.filter((x) => x !== k) : [...t, k]);

  const apply = () => latest && s.mutate("Applying reference techniques", () => api.post<Project>(`/api/projects/${p.id}/reference/apply`, {
    analysis_id: latest.id, shot_index: selectedShotIdx, techniques: techs,
  }), "Reference techniques adapted to your unlocked shots");

  return (
    <div>
      <ViewHeader title="Reference Video Director & Analyzer" subtitle="Analyzes uploaded footage locally via FFmpeg — extracts shot cuts, rhythm, lighting and palette without copying frame-for-frame." icon={<ScanSearch className="w-5 h-5" />}
        actions={<label className="btn-primary cursor-pointer"><Upload className="w-3.5 h-3.5" />Upload reference video
          <input type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>} />
      <div className="p-5 space-y-5 max-w-7xl">
        {!latest ? (
          <EmptyState icon={<ScanSearch className="w-6 h-6" />} title="No reference video analyzed yet" body="Upload an MP4, MOV or WebM reference video. Analysis runs locally on your machine with FFmpeg and never uploads your media to external providers." />
        ) : (
          <>
            <div className="panel p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-white">{latest.filename}</div>
                <div className="text-xs text-slate-400 mt-0.5">{latest.duration_seconds}s · {latest.analysis.shot_count} detected shots · avg {latest.analysis.average_shot_length}s/shot · {latest.analysis.editing_rhythm}</div>
                <div className="text-[11px] text-amber-300/90 mt-1">⚠ {latest.analysis.disclaimer}</div>
              </div>
              <Swatches colors={latest.analysis.palette || []} size={22} />
            </div>

            <div className="panel p-4 space-y-3">
              <div className="section-title">Select techniques to adapt to your original project (Shot #{selectedShotIdx + 1})</div>
              <div className="flex flex-wrap gap-2">
                {TECHNIQUES.map(([k, label]) => (
                  <button key={k} onClick={() => toggleTech(k)} className={cn("btn h-7", techs.includes(k) && "border-violet-500 bg-violet-950/40 text-violet-200")}>{label}</button>
                ))}
                <button className="btn-primary h-7 ml-auto" disabled={!techs.length || !p.shots.length} onClick={apply}><Wand2 className="w-3.5 h-3.5" />Apply to project</button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(latest.analysis.shots || []).map((sh: any) => (
                <button key={sh.index} onClick={() => setSelectedShotIdx(sh.index)}
                  className={cn("panel overflow-hidden text-left", selectedShotIdx === sh.index ? "border-violet-500" : "hover:border-slate-600")}>
                  <div className="aspect-video bg-black relative">
                    {sh.thumbnail_url && <img src={sh.thumbnail_url} alt="" className="w-full h-full object-cover" />}
                    <span className="absolute top-2 left-2 chip bg-black/80 text-white font-mono">{sh.start}s – {sh.end}s ({sh.duration}s)</span>
                  </div>
                  <div className="p-3 space-y-1 text-[11px]">
                    <div className="flex justify-between"><Badge tone="blue">{sh.estimated_shot_size}</Badge><Swatches colors={sh.palette || []} size={12} /></div>
                    <div className="text-slate-300">{sh.estimated_movement}</div>
                    <div className="text-slate-500">{sh.estimated_lens} · {sh.lighting} · {sh.transition_in}</div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
