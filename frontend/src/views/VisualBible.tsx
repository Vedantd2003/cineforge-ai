"use client";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, ShieldAlert, Trash2, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, Field, Modal, Select, ViewHeader } from "@/components/ui";

export function VisualBible() {
  const s = useStudio();
  const p = s.project!;
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState("character");
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [notes, setNotes] = useState("");
  const [warnings, setWarnings] = useState<any[] | null>(null);

  const checkContinuity = async () => {
    const r = await s.run("Checking continuity", () => api.get<{ warnings: any[] }>(`/api/projects/${p.id}/continuity`));
    if (r) setWarnings(r.warnings);
  };

  const add = async () => {
    if (!name.trim()) return;
    await s.mutate("Adding Visual Bible entry", () => api.post<Project>(`/api/projects/${p.id}/visual-bible`, {
      category: cat, name, description: desc, attributes_json: { notes },
    }), "Visual Bible updated");
    setOpen(false); setName(""); setDesc(""); setNotes("");
  };

  const cats = ["character", "environment", "object", "style"] as const;

  return (
    <div>
      <ViewHeader title="Project Visual Bible" subtitle="Reusable character, environment, prop and style references that keep every shot consistent." icon={<Users className="w-5 h-5" />}
        actions={<>
          <button className="btn" onClick={checkContinuity}><ShieldAlert className="w-3.5 h-3.5 text-amber-400" />Check continuity</button>
          <button className="btn-primary" onClick={() => setOpen(true)}><Plus className="w-3.5 h-3.5" />Add entry</button>
        </>} />
      <div className="p-5 space-y-5 max-w-6xl">
        {warnings && (
          <div className="panel p-4 border-amber-800/60 bg-amber-950/20 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              {warnings.length ? <><AlertTriangle className="w-4 h-4" />{warnings.length} continuity warning(s) detected</> : <><CheckCircle2 className="w-4 h-4 text-emerald-400" />No continuity conflicts found across {p.shots.length} shots.</>}
            </div>
            {warnings.map((w, i) => (
              <div key={i} className="text-xs text-slate-300 flex gap-2"><Badge tone="amber">{w.type}</Badge><span>{w.message}</span></div>
            ))}
          </div>
        )}

        {cats.map((c) => {
          const items = p.visual_bible.filter((a) => a.category === c);
          return (
            <section key={c}>
              <h3 className="section-title mb-2">{c}s ({items.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {items.map((a) => (
                  <div key={a.id} className="panel p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-white">{a.name}</div>
                        <p className="text-xs text-slate-400 mt-1">{a.description}</p>
                      </div>
                      <button className="btn-danger h-7 w-7 px-0" aria-label="Delete" onClick={() => s.mutate("Deleting", () => api.del<Project>(`/api/visual-bible/${a.id}`), "Removed")}><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-studio-border text-[11px]">
                      {Object.entries(a.attributes_json || {}).slice(0, 6).map(([k, v]) => (
                        <div key={k}><span className="text-slate-500">{k.replace(/_/g, " ")}: </span><span className="text-slate-300">{Array.isArray(v) ? v.join(", ") : String(v)}</span></div>
                      ))}
                    </div>
                  </div>
                ))}
                {!items.length && <div className="panel p-4 text-xs text-slate-500">No {c} profiles yet.</div>}
              </div>
            </section>
          );
        })}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add Visual Bible profile">
        <div className="space-y-3">
          <Field label="Category"><Select value={cat} options={["character", "environment", "object", "style"]} onChange={setCat} /></Field>
          <Field label="Name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kai — Protagonist" /></Field>
          <Field label="Visual description"><textarea className="textarea" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Clothing, proportions, materials, lighting rules…" /></Field>
          <Field label="Continuity rule"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Keep jacket zipper blue, maintain left-to-right axis…" /></Field>
          <div className="flex justify-end gap-2 pt-2"><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn-primary" onClick={add}>Add profile</button></div>
        </div>
      </Modal>
    </div>
  );
}
