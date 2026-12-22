"use client";
import { useState } from "react";
import { api, fmtTime } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Job } from "@/lib/types";
import { Badge, cn } from "./ui";

const TABS = ["Timeline", "Jobs", "Activity"] as const;

export function BottomPanel() {
  const { project, bottomCollapsed, playhead, setPlayhead, selectShot, selectedShotId, setProject, toast } = useStudio();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Timeline");
  if (bottomCollapsed || !project) return null;
  const total = Math.max(1, project.shots.reduce((a, s) => a + s.duration, 0));

  const cancel = async (j: Job) => {
    await api.post(`/api/jobs/${j.id}/cancel`);
    setProject(await api.get(`/api/projects/${project.id}`), false);
    toast("Job cancelled");
  };

  return (
    <section aria-label="Bottom panel" className="h-40 shrink-0 border-t border-studio-border bg-studio-panel flex flex-col">
      <div className="flex items-center h-8 px-2 border-b border-studio-border gap-1" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={cn("px-3 h-6 rounded text-[11px]", tab === t ? "bg-studio-elevated text-white" : "text-slate-500 hover:text-slate-300")}>
            {t}{t === "Jobs" && project.generation_jobs.some((j) => j.status === "running") && " •"}
          </button>
        ))}
        <div className="flex-1" />
        <span className="text-[10px] font-mono text-slate-500">{fmtTime(playhead)} / {fmtTime(total)}</span>
      </div>
      <div className="flex-1 overflow-auto">
        {tab === "Timeline" && (
          <div className="p-2">
            <div className="relative h-5 mb-1 cursor-pointer" onClick={(e) => {
              const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
              setPlayhead(((e.clientX - r.left) / r.width) * total);
            }}>
              {Array.from({ length: Math.ceil(total) + 1 }).map((_, i) => (
                <span key={i} className="absolute text-[9px] text-slate-600 font-mono" style={{ left: `${(i / total) * 100}%` }}>{i % 5 === 0 ? `${i}s` : "·"}</span>
              ))}
            </div>
            <div className="relative h-16 flex rounded overflow-hidden border border-studio-border">
              {project.shots.map((s) => (
                <button key={s.id} onClick={() => { selectShot(s.id); setPlayhead(s.start_time); }} title={`${s.shot_number} · ${s.title}`}
                  className={cn("relative h-full border-r border-black/60 overflow-hidden group", selectedShotId === s.id && "ring-2 ring-inset ring-violet-500")}
                  style={{ width: `${(s.duration / total) * 100}%` }}>
                  <img src={s.thumbnail_url} alt="" className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-90" />
                  <span className="absolute left-1 top-1 text-[9px] font-bold bg-black/70 px-1 rounded">S{s.shot_number}</span>
                  <span className="absolute left-1 bottom-1 text-[9px] text-slate-300 bg-black/70 px-1 rounded truncate max-w-[90%]">{s.camera_movement}</span>
                </button>
              ))}
              <div className="absolute top-0 bottom-0 w-px bg-rose-500 pointer-events-none" style={{ left: `${(playhead / total) * 100}%` }} />
            </div>
          </div>
        )}
        {tab === "Jobs" && (
          <table className="w-full text-[11px]">
            <thead className="text-slate-500 text-left"><tr><th className="px-3 py-1">Job</th><th>Provider</th><th>Status</th><th>Progress</th><th>Cost</th><th>Notes</th><th /></tr></thead>
            <tbody>
              {project.generation_jobs.map((j) => (
                <tr key={j.id} className="border-t border-studio-border">
                  <td className="px-3 py-1 font-mono">{j.job_type}</td>
                  <td>{j.provider}{j.is_demo && <span className="text-amber-400"> (demo)</span>}</td>
                  <td><Badge tone={j.status === "completed" ? "emerald" : j.status === "failed" ? "rose" : j.status === "running" ? "blue" : "slate"}>{j.status}</Badge></td>
                  <td><div className="w-24 h-1.5 bg-studio-canvas rounded"><div className="h-full bg-violet-500 rounded" style={{ width: `${j.progress}%` }} /></div></td>
                  <td>${j.estimated_cost_usd.toFixed(2)}</td>
                  <td className="text-slate-500 truncate max-w-[340px]">{j.logs[j.logs.length - 1]?.msg}</td>
                  <td>{["queued", "running"].includes(j.status) && <button className="btn h-5 text-[10px]" onClick={() => cancel(j)}>Cancel</button>}</td>
                </tr>
              ))}
              {!project.generation_jobs.length && <tr><td className="px-3 py-3 text-slate-500" colSpan={7}>No generation jobs yet.</td></tr>}
            </tbody>
          </table>
        )}
        {tab === "Activity" && (
          <ul className="text-[11px] divide-y divide-studio-border">
            {project.history.map((h) => (
              <li key={h.id} className="px-3 py-1 flex gap-3">
                <span className="text-slate-600 font-mono w-36 shrink-0">{new Date(h.created_at).toLocaleString()}</span>
                <span className="text-violet-300 w-28 shrink-0 truncate">{h.actor}</span>
                <span className="text-slate-200">{h.action}</span>
                <span className="text-slate-500 truncate">{h.details}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
