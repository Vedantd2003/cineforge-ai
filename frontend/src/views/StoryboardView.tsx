"use client";
import { useState } from "react";
import { Camera, Check, Clapperboard, Copy, GitCompare, History, ImagePlus, Lock, MessageSquarePlus, Plus, RefreshCw, Trash2, Wand2, X } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project, Shot } from "@/lib/types";
import { Badge, EmptyState, Modal, Swatches, ViewHeader, cn } from "@/components/ui";

export function StoryboardView() {
  const s = useStudio();
  const p = s.project!;
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [versionsFor, setVersionsFor] = useState<Shot | null>(null);
  const [frames, setFrames] = useState<Shot | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");

  if (!p.shots.length)
    return <EmptyState icon={<Clapperboard className="w-6 h-6" />} title="Storyboard is empty" body="Direct the project to generate a shot-by-shot storyboard, or add shots manually."
      action={<div className="flex gap-2"><button className="btn-primary" onClick={() => s.setView("director")}>Open AI Director</button><button className="btn" onClick={() => addShot()}>Add shot</button></div>} />;

  function addShot() {
    s.mutate("Adding shot", () => api.post<Project>(`/api/projects/${p.id}/shots`, { title: "New Shot", purpose: "Advance the story beat", description: "Describe the frame", character_action: "Describe the action" }), "Shot added");
  }
  const drop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const ids = p.shots.map((x) => x.id).filter((x) => x !== dragId);
    ids.splice(ids.indexOf(targetId), 0, dragId);
    s.mutate("Reordering shots", () => api.post<Project>(`/api/projects/${p.id}/shots/reorder`, { shot_ids: ids }), "Shots reordered");
    setDragId(null); setOverId(null);
  };
  const regen = (shot: Shot, mode: string) => s.mutate(`Regenerating shot ${shot.shot_number} (${mode})`, () => api.post<Project>(`/api/shots/${shot.id}/regenerate`, { mode, provider: s.provider }), `Shot ${shot.shot_number} regenerated (${mode.replace("_", " ")})`);
  const shots = p.shots.filter((x) => filter === "all" || x.approval_status === filter);
  const approved = p.shots.filter((x) => x.approval_status === "approved").length;

  return (
    <div>
      <ViewHeader title="Storyboard Studio" subtitle={`${p.shots.length} shots · ${p.shots.reduce((a, x) => a + x.duration, 0).toFixed(1)}s · ${approved} approved · drag cards to reorder`} icon={<Clapperboard className="w-5 h-5" />}
        actions={<>
          <select className="input h-8 w-32" value={filter} onChange={(e) => setFilter(e.target.value as any)} aria-label="Filter shots">
            <option value="all">All shots</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
          </select>
          <button className="btn" onClick={addShot}><Plus className="w-3.5 h-3.5" />Add shot</button>
          <button className="btn-primary" onClick={() => s.setView("export")}>Export storyboard</button>
        </>} />
      <div className="p-5 grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
        {shots.map((shot) => (
          <article key={shot.id} draggable={!shot.is_locked}
            onDragStart={() => setDragId(shot.id)} onDragOver={(e) => { e.preventDefault(); setOverId(shot.id); }} onDragLeave={() => setOverId(null)} onDrop={() => drop(shot.id)}
            onClick={() => s.selectShot(shot.id)}
            className={cn("panel overflow-hidden cursor-pointer transition-all", s.selectedShotId === shot.id ? "border-violet-500 shadow-lg shadow-violet-950" : "hover:border-slate-600",
              overId === shot.id && dragId !== shot.id && "ring-2 ring-blue-500", dragId === shot.id && "opacity-40")}>
            <div className="relative aspect-video bg-black overflow-hidden">
              <img src={shot.thumbnail_url} alt={`Shot ${shot.shot_number}: ${shot.title}`} className="w-full h-full object-cover" />
              <div className="absolute top-2 left-2 flex items-center gap-1 whitespace-nowrap">
                <span className="chip bg-black/80 border-white/10 text-white font-bold">SHOT {shot.shot_number}</span>
                <span className="chip bg-black/80 border-white/10 text-slate-300">SC {shot.scene_number}</span>
              </div>
              <div className="absolute top-2 right-2 flex items-center gap-1 whitespace-nowrap">
                {shot.is_locked && <span className="chip bg-amber-900/90 border-amber-700 text-amber-100"><Lock className="w-3 h-3" />Locked</span>}
                <Badge tone={shot.approval_status === "approved" ? "emerald" : shot.approval_status === "rejected" ? "rose" : "slate"}>{shot.approval_status}</Badge>
              </div>
              <div className="absolute bottom-2 right-2 chip bg-black/80 border-white/10 text-slate-200 font-mono whitespace-nowrap">{shot.start_time.toFixed(1)}s · {shot.duration}s</div>
            </div>
            <div className="p-3 space-y-2">
              <div>
                <h3 className="text-sm font-semibold text-white">{shot.title}</h3>
                <p className="text-[11px] text-violet-300">{shot.purpose}</p>
              </div>
              <p className="text-xs text-slate-400 line-clamp-2">{shot.character_action}</p>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                {[["Size", shot.shot_size], ["Angle", shot.camera_angle], ["Lens", shot.lens], ["Move", shot.camera_movement], ["Light", shot.lighting], ["Mood", shot.mood],
                  ["VFX", shot.vfx], ["Sound", shot.sound], ["Transition", shot.transition], ["Comp.", shot.composition]].map(([k, v]) => (
                  <div key={k} className="flex gap-1.5 min-w-0"><dt className="text-slate-600 shrink-0 w-14">{k}</dt><dd className="text-slate-300 truncate" title={v}>{v}</dd></div>
                ))}
              </dl>
              <div className="flex items-center justify-between pt-1">
                <Swatches colors={shot.color_palette} />
                <span className="text-[10px] text-slate-600">v{shot.version} · {shot.annotations_json.length} notes</span>
              </div>
              <div className="flex flex-wrap gap-1 pt-1 border-t border-studio-border" onClick={(e) => e.stopPropagation()}>
                <IconBtn title="Approve" onClick={() => s.mutate("Approving", () => api.patch<Project>(`/api/shots/${shot.id}`, { approval_status: "approved", is_locked: true }), `Shot ${shot.shot_number} approved & locked`)}><Check className="w-3.5 h-3.5 text-emerald-400" /></IconBtn>
                <IconBtn title="Reject" onClick={() => s.mutate("Rejecting", () => api.patch<Project>(`/api/shots/${shot.id}`, { approval_status: "rejected", is_locked: false }))}><X className="w-3.5 h-3.5 text-rose-400" /></IconBtn>
                <IconBtn title={shot.is_locked ? "Unlock" : "Lock"} onClick={() => s.mutate("Toggling lock", () => api.patch<Project>(`/api/shots/${shot.id}`, { is_locked: !shot.is_locked }))}><Lock className={cn("w-3.5 h-3.5", shot.is_locked && "text-amber-400")} /></IconBtn>
                <span className="w-px bg-studio-border mx-0.5" />
                <IconBtn title="Regenerate shot" disabled={shot.is_locked} onClick={() => regen(shot, "full")}><RefreshCw className="w-3.5 h-3.5" /></IconBtn>
                <IconBtn title="Regenerate image only" disabled={shot.is_locked} onClick={() => regen(shot, "image_only")}><ImagePlus className="w-3.5 h-3.5" /></IconBtn>
                <IconBtn title="Regenerate prompts only" disabled={shot.is_locked} onClick={() => regen(shot, "prompt_only")}><Wand2 className="w-3.5 h-3.5" /></IconBtn>
                <IconBtn title="Alternative camera angle" disabled={shot.is_locked} onClick={() => regen(shot, "alt_angle")}><Camera className="w-3.5 h-3.5" /></IconBtn>
                <span className="w-px bg-studio-border mx-0.5" />
                <IconBtn title="Start / end frames" onClick={() => setFrames(shot)}><GitCompare className="w-3.5 h-3.5" /></IconBtn>
                <IconBtn title="Versions & compare" onClick={() => setVersionsFor(shot)}><History className="w-3.5 h-3.5" /></IconBtn>
                <IconBtn title="Add annotation" onClick={() => {
                  const text = prompt("Annotation for shot " + shot.shot_number);
                  if (text) s.mutate("Adding note", () => api.patch<Project>(`/api/shots/${shot.id}`, { annotations_json: [...shot.annotations_json, { id: crypto.randomUUID(), text, created_at: new Date().toISOString() }] }), "Annotation added");
                }}><MessageSquarePlus className="w-3.5 h-3.5" /></IconBtn>
                <label className="btn-ghost h-7 w-7 px-0 cursor-pointer" title="Upload replacement image">
                  <ImagePlus className="w-3.5 h-3.5 text-blue-400" />
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) s.mutate("Uploading image", () => api.upload<Project>(`/api/shots/${shot.id}/replace-image`, f), "Replacement image applied");
                  }} />
                </label>
                <IconBtn title="Duplicate" onClick={() => s.mutate("Duplicating", () => api.post<Project>(`/api/shots/${shot.id}/duplicate`), "Shot duplicated")}><Copy className="w-3.5 h-3.5" /></IconBtn>
                <IconBtn title="Delete" disabled={shot.is_locked} onClick={() => confirm(`Delete shot ${shot.shot_number}?`) && s.mutate("Deleting", () => api.del<Project>(`/api/shots/${shot.id}`), "Shot deleted")}><Trash2 className="w-3.5 h-3.5 text-rose-400" /></IconBtn>
              </div>
              {shot.annotations_json.length > 0 && (
                <ul className="text-[11px] text-amber-200/80 space-y-0.5">{shot.annotations_json.slice(-2).map((a) => <li key={a.id}>✎ {a.text}</li>)}</ul>
              )}
            </div>
          </article>
        ))}
      </div>
      <VersionsModal shot={versionsFor} onClose={() => setVersionsFor(null)} />
      <Modal open={!!frames} onClose={() => setFrames(null)} title={`Shot ${frames?.shot_number} — start & end frames`} wide>
        {frames && (
          <div className="grid grid-cols-2 gap-3">
            {[["Start frame", frames.start_frame_url, frames.prompts_json.start_frame_prompt], ["End frame", frames.end_frame_url, frames.prompts_json.end_frame_prompt]].map(([l, u, pr]) => (
              <div key={l}><div className="label">{l}</div>{u ? <img src={u} alt={l} className="w-full rounded border border-studio-border" /> : <div className="aspect-video skeleton" />}<p className="text-[11px] text-slate-500 mt-2">{pr}</p></div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}

function IconBtn({ children, title, onClick, disabled }: { children: React.ReactNode; title: string; onClick: () => void; disabled?: boolean }) {
  return <button className="btn-ghost h-7 w-7 px-0" title={title} aria-label={title} onClick={onClick} disabled={disabled}>{children}</button>;
}

function VersionsModal({ shot, onClose }: { shot: Shot | null; onClose: () => void }) {
  const s = useStudio();
  const [versions, setVersions] = useState<any[] | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  if (shot && loadedFor !== `${shot.id}:${shot.version}`) {
    setLoadedFor(`${shot.id}:${shot.version}`);
    setVersions(null);
    setCompare([]);
    api.get<any[]>(`/api/shots/${shot.id}/versions`).then(setVersions).catch((e) => s.toast(e.message, "error"));
  }
  const pair = versions?.filter((v) => compare.includes(v.id)) ?? [];
  const fields = ["thumbnail_url", "shot_size", "camera_angle", "lens", "camera_movement", "lighting", "vfx", "transition", "duration"];
  return (
    <Modal open={!!shot} onClose={onClose} title={`Shot ${shot?.shot_number} — version history`} wide>
      {!versions ? <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-10" />)}</div> : (
        <div className="space-y-4">
          <p className="text-[11px] text-slate-500">Select two versions to compare side by side. Restoring creates a new version — nothing is destroyed.</p>
          <ul className="divide-y divide-studio-border border border-studio-border rounded">
            {versions.map((v) => (
              <li key={v.id} className="flex items-center gap-3 px-3 py-2 text-xs">
                <input type="checkbox" checked={compare.includes(v.id)} aria-label={`Compare v${v.version_number}`}
                  onChange={(e) => setCompare((c) => e.target.checked ? [...c.slice(-1), v.id] : c.filter((x) => x !== v.id))} />
                <img src={v.snapshot.thumbnail_url} alt="" className="w-20 aspect-video object-cover rounded" />
                <span className="font-mono text-violet-300">v{v.version_number}</span>
                <span className="flex-1 text-slate-300 truncate">{v.change_note}</span>
                <span className="text-slate-600">{new Date(v.created_at).toLocaleString()}</span>
                <button className="btn h-6 text-[10px]" disabled={shot?.is_locked} onClick={() => s.mutate("Restoring version", () => api.post<Project>(`/api/shots/${shot!.id}/versions/${v.id}/restore`), `Restored v${v.version_number}`).then(onClose)}>Restore</button>
              </li>
            ))}
          </ul>
          {pair.length === 2 && (
            <div className="grid grid-cols-2 gap-3">
              {pair.map((v) => (
                <div key={v.id} className="panel p-3 bg-studio-canvas space-y-1">
                  <div className="text-xs font-semibold text-violet-300">v{v.version_number}</div>
                  {fields.map((f) => f === "thumbnail_url" ? <img key={f} src={v.snapshot[f]} alt="" className="w-full rounded" /> : (
                    <div key={f} className={cn("text-[11px]", pair[0].snapshot[f] !== pair[1].snapshot[f] && "text-amber-300")}><span className="text-slate-600">{f}: </span>{String(v.snapshot[f])}</div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
