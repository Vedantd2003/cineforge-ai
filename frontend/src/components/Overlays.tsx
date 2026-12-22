"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Send, X } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { NAV } from "./Sidebar";
import { Spinner, cn } from "./ui";

export function CommandPalette() {
  const s = useStudio();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands = useMemo(() => {
    const list: { label: string; hint: string; run: () => void }[] = NAV.filter((n) => !n.needsProject || s.project).map((n) => ({
      label: `Go to ${n.label}`, hint: n.group, run: () => s.setView(n.id),
    }));
    if (s.project) {
      const p = s.project;
      list.push(
        { label: "Re-run AI Director (preserves locked shots)", hint: "Pipeline", run: () => s.mutate("Directing production", () => api.post<Project>(`/api/projects/${p.id}/direct`, { provider: s.provider }), "Production re-directed") },
        { label: "Run Quality Review", hint: "QC", run: () => s.mutate("Reviewing", () => api.post<Project>(`/api/projects/${p.id}/review`), "Review complete") },
        { label: "Export Storyboard PDF", hint: "Export", run: () => s.setView("export") },
        { label: "Open AI Assistant", hint: "AI", run: () => s.toggle("assistantOpen", true) },
      );
      p.shots.forEach((sh) => list.push({ label: `Select Shot ${sh.shot_number} — ${sh.title}`, hint: "Shot", run: () => { s.selectShot(sh.id); s.setView("storyboard"); } }));
    }
    s.projects.forEach((pr) => list.push({ label: `Open project: ${pr.name}`, hint: "Project", run: () => s.openProject(pr.id).then(() => s.setView("storyboard")) }));
    return list;
  }, [s.project, s.projects, s.provider]);

  const filtered = commands.filter((c) => c.label.toLowerCase().includes(q.toLowerCase())).slice(0, 14);
  useEffect(() => { if (s.paletteOpen) { setQ(""); setIdx(0); setTimeout(() => inputRef.current?.focus(), 10); } }, [s.paletteOpen]);
  if (!s.paletteOpen) return null;
  const exec = (i: number) => { filtered[i]?.run(); s.toggle("paletteOpen", false); };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-[12vh]" onClick={() => s.toggle("paletteOpen", false)}>
      <div className="panel w-[560px] shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Command palette">
        <div className="flex items-center gap-2 px-3 h-11 border-b border-studio-border">
          <Search className="w-4 h-4 text-slate-500" />
          <input ref={inputRef} className="flex-1 bg-transparent outline-none text-sm" placeholder="Type a command, shot or workspace…" value={q}
            onChange={(e) => { setQ(e.target.value); setIdx(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(filtered.length - 1, i + 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
              if (e.key === "Enter") exec(idx);
              if (e.key === "Escape") s.toggle("paletteOpen", false);
            }} />
        </div>
        <ul className="max-h-[380px] overflow-auto py-1" role="listbox">
          {filtered.map((c, i) => (
            <li key={c.label} role="option" aria-selected={i === idx}>
              <button onMouseEnter={() => setIdx(i)} onClick={() => exec(i)} className={cn("w-full flex justify-between px-3 py-2 text-xs text-left", i === idx ? "bg-violet-600/20 text-white" : "text-slate-300")}>
                <span>{c.label}</span><span className="text-[10px] text-slate-500">{c.hint}</span>
              </button>
            </li>
          ))}
          {!filtered.length && <li className="px-3 py-4 text-xs text-slate-500">No matching commands.</li>}
        </ul>
      </div>
    </div>
  );
}

export function AssistantPanel() {
  const s = useStudio();
  const [msg, setMsg] = useState("");
  const [log, setLog] = useState<{ role: "user" | "ai"; text: string }[]>([
    { role: "ai", text: "I'm your AI Director. I understand the whole project and only modify the shots your note targets. Try: \"Make shot 04 more cinematic\" or \"Improve the transition between shots 3 and 4\"." },
  ]);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [log]);
  if (!s.assistantOpen || !s.project) return null;

  const send = async (text: string) => {
    if (!text.trim() || !s.project) return;
    setLog((l) => [...l, { role: "user", text }]);
    setMsg("");
    setSending(true);
    try {
      const r = await api.post<{ project: Project; reply: string }>(`/api/projects/${s.project.id}/assistant`, { command: text, provider: s.provider });
      s.setProject(r.project);
      setLog((l) => [...l, { role: "ai", text: r.reply }]);
    } catch (e: any) {
      setLog((l) => [...l, { role: "ai", text: `⚠ ${e.message}` }]);
    } finally {
      setSending(false);
    }
  };

  const quick = ["Make shot 04 more cinematic", "Replace the slow zoom in shot 02 with a tracking shot", "Add a dramatic comic-book impact frame to shot 04",
    "Make the lighting darker and more mysterious", "Improve the transition between shots 3 and 4", "Reduce unnecessary animation"];

  return (
    <div className="fixed right-4 bottom-4 z-40 w-[380px] h-[520px] panel shadow-2xl shadow-black flex flex-col" role="complementary" aria-label="AI Director assistant">
      <div className="h-10 flex items-center justify-between px-3 border-b border-studio-border">
        <span className="text-xs font-semibold">AI Director Assistant</span>
        <button className="btn-ghost h-6 w-6 px-0" onClick={() => s.toggle("assistantOpen", false)} aria-label="Close assistant"><X className="w-3.5 h-3.5" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {log.map((m, i) => (
          <div key={i} className={cn("text-xs leading-relaxed rounded-lg px-3 py-2 max-w-[92%]", m.role === "user" ? "ml-auto bg-violet-600/30 text-violet-50" : "bg-studio-elevated text-slate-300")}>{m.text}</div>
        ))}
        {sending && <div className="text-xs text-slate-500 flex items-center gap-2"><Spinner /> Director is reworking the shot…</div>}
        <div ref={endRef} />
      </div>
      <div className="px-3 pb-2 flex flex-wrap gap-1">
        {quick.map((q) => <button key={q} className="chip bg-studio-canvas border-studio-border text-slate-400 hover:text-white" onClick={() => send(q)}>{q}</button>)}
      </div>
      <form className="p-2 border-t border-studio-border flex gap-1.5" onSubmit={(e) => { e.preventDefault(); send(msg); }}>
        <input className="input" placeholder="Give a director's note…" value={msg} onChange={(e) => setMsg(e.target.value)} aria-label="Director note" />
        <button className="btn-primary w-9 px-0" disabled={sending || !msg.trim()} aria-label="Send"><Send className="w-3.5 h-3.5" /></button>
      </form>
    </div>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useStudio();
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-6 z-[60] flex flex-col gap-2 items-center" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} onClick={() => dismissToast(t.id)}
          className={cn("px-4 py-2 rounded-lg text-xs shadow-xl border cursor-pointer max-w-xl", t.kind === "error" ? "bg-rose-950 border-rose-800 text-rose-100" : t.kind === "success" ? "bg-emerald-950 border-emerald-800 text-emerald-100" : "bg-studio-elevated border-studio-border text-slate-200")}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
