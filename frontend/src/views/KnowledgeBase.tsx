"use client";
import { useEffect, useState } from "react";
import { BookOpen, Plus, Search, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import { Badge, Field, Modal, ViewHeader } from "@/components/ui";

export function KnowledgeBase() {
  const s = useStudio();
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: "Cinematography", title: "", content: "", tags: "" });

  const load = async (query = q) => setItems(await api.get<any[]>(`/api/knowledge?q=${encodeURIComponent(query)}`));
  useEffect(() => { load(""); }, []);

  const add = async () => {
    if (!form.title.trim() || !form.content.trim()) return;
    await s.run("Saving note", () => api.post("/api/knowledge", { ...form, tags: form.tags.split(",").map((x) => x.trim()).filter(Boolean) }), "Filmmaking note saved");
    setOpen(false); setForm({ category: "Cinematography", title: "", content: "", tags: "" }); load();
  };

  return (
    <div>
      <ViewHeader title="Cinematic Knowledge Base (RAG)" subtitle="Filmmaking principles retrieved contextually during AI direction. Add your own notes and house rules." icon={<BookOpen className="w-5 h-5" />}
        actions={<>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input className="input pl-8 w-56" placeholder="Search film principles…" value={q} onChange={(e) => { setQ(e.target.value); load(e.target.value); }} />
          </div>
          <button className="btn-primary" onClick={() => setOpen(true)}><Plus className="w-3.5 h-3.5" />Add note</button>
        </>} />
      <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3 max-w-6xl">
        {items.map((it) => (
          <article key={it.id} className="panel p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge tone={it.is_user_note ? "cyan" : "violet"}>{it.category}</Badge>
                <h3 className="text-sm font-semibold text-white mt-1.5">{it.title}</h3>
              </div>
              {it.is_user_note && <button className="btn-danger h-7 w-7 px-0" onClick={() => api.del(`/api/knowledge/${it.id}`).then(() => load())}><Trash2 className="w-3.5 h-3.5" /></button>}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">{it.content}</p>
            <div className="flex flex-wrap gap-1 pt-1">
              {(it.tags || []).map((t: string) => <span key={t} className="chip bg-studio-canvas border-studio-border text-slate-500">#{t}</span>)}
            </div>
          </article>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add filmmaking principle or note">
        <div className="space-y-3">
          <Field label="Category"><input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
          <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Emotional Silence Before Reveal" /></Field>
          <Field label="Filmmaking guidance"><textarea className="textarea" rows={4} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></Field>
          <Field label="Tags (comma-separated)"><input className="input" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="silence, reveal, pacing" /></Field>
          <div className="flex justify-end gap-2 pt-2"><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn-primary" onClick={add}>Save note</button></div>
        </div>
      </Modal>
    </div>
  );
}
