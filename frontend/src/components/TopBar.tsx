"use client";
import { Command, MessageSquare, PanelBottom, PanelLeft, PanelRight, Redo2, Undo2 } from "lucide-react";
import { useStudio } from "@/lib/store";
import { DemoBadge, Spinner, cn } from "./ui";

export function TopBar() {
  const s = useStudio();
  return (
    <header className="h-12 shrink-0 flex items-center gap-3 px-3 border-b border-studio-border bg-studio-panel">
      <button className="btn-ghost h-7 w-7 px-0" onClick={() => s.toggle("leftCollapsed")} aria-label="Toggle sidebar" title="Toggle sidebar ([)"><PanelLeft className="w-4 h-4" /></button>
      <div className="min-w-0 flex items-center gap-2 whitespace-nowrap">
        {s.project ? (
          <>
            <span className="text-sm font-semibold text-white truncate max-w-[240px]">{s.project.name}</span>
            <DemoBadge demo={s.project.is_demo_output} />
            <span className="text-[11px] text-slate-500 truncate hidden xl:inline max-w-[340px]">{s.project.tagline}</span>
          </>
        ) : (
          <span className="text-sm text-slate-400">From Idea to Cinematic Production.</span>
        )}
      </div>
      <div className="flex-1" />
      {s.busy && (
        <div className="flex items-center gap-2 text-xs text-violet-300 bg-violet-950/40 border border-violet-900 rounded-md px-2.5 h-7 whitespace-nowrap" role="status">
          <Spinner /> {s.busy}
        </div>
      )}
      <button className="btn-ghost h-7 w-7 px-0 shrink-0" disabled={!s.undoStack.length} onClick={s.undo} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 className="w-4 h-4" /></button>
      <button className="btn-ghost h-7 w-7 px-0 shrink-0" disabled={!s.redoStack.length} onClick={s.redo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><Redo2 className="w-4 h-4" /></button>
      <button className="btn h-7 text-slate-400 whitespace-nowrap shrink-0" onClick={() => s.toggle("paletteOpen", true)} title="Command palette">
        <Command className="w-3.5 h-3.5" /> <span className="hidden md:inline">Commands</span> <kbd className="text-[9px] bg-studio-canvas px-1 rounded border border-studio-border">Ctrl K</kbd>
      </button>
      <select className="input h-7 w-40" value={s.provider} onChange={(e) => s.setProvider(e.target.value)} aria-label="AI provider" title="AI provider for direction">
        <option value="demo">Demo (local, free)</option>
        <option value="gemini">Google Gemini</option>
        <option value="openai">OpenAI</option>
        <option value="anthropic">Anthropic Claude</option>
        <option value="openrouter">OpenRouter</option>
        <option value="ollama">Ollama (local)</option>
      </select>
      <button className={cn("btn h-7", s.assistantOpen && "border-violet-600 text-violet-200")} disabled={!s.project} onClick={() => s.toggle("assistantOpen")} title="AI Director Assistant (Ctrl+J)">
        <MessageSquare className="w-3.5 h-3.5" /> Assistant
      </button>
      <button className="btn-ghost h-7 w-7 px-0" onClick={() => s.toggle("bottomCollapsed")} aria-label="Toggle bottom panel"><PanelBottom className="w-4 h-4" /></button>
      <button className="btn-ghost h-7 w-7 px-0" onClick={() => s.toggle("rightCollapsed")} aria-label="Toggle inspector"><PanelRight className="w-4 h-4" /></button>
    </header>
  );
}
