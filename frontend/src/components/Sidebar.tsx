"use client";
import {
  Aperture, BookOpen, Camera, Clapperboard, Clock, Download, Film, FolderOpen, Gauge, Layers, LayoutDashboard,
  Library, Lightbulb, Mic, Music, Palette, ScanSearch, Settings, Sparkles, Swords, Target, Users, Wand2, ShieldCheck,
} from "lucide-react";
import { useStudio, type ViewId } from "@/lib/store";
import { cn } from "./ui";

export const NAV: { id: ViewId; label: string; icon: any; group: string; needsProject?: boolean }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Studio" },
  { id: "director", label: "AI Director", icon: Sparkles, group: "Studio" },
  { id: "strategy", label: "Creative Strategy", icon: Target, group: "Pre-production", needsProject: true },
  { id: "storyboard", label: "Storyboard", icon: Clapperboard, group: "Pre-production", needsProject: true },
  { id: "camera", label: "Camera Studio", icon: Camera, group: "Pre-production", needsProject: true },
  { id: "action", label: "Action Studio", icon: Swords, group: "Pre-production", needsProject: true },
  { id: "bible", label: "Visual Bible", icon: Users, group: "Pre-production", needsProject: true },
  { id: "styles", label: "Style Library", icon: Palette, group: "Pre-production" },
  { id: "reference", label: "Reference Analyzer", icon: ScanSearch, group: "Production", needsProject: true },
  { id: "motion", label: "Motion Graphics", icon: Wand2, group: "Production", needsProject: true },
  { id: "lighting", label: "Lighting & Color", icon: Lightbulb, group: "Production", needsProject: true },
  { id: "script", label: "Script & Voice-over", icon: Mic, group: "Production", needsProject: true },
  { id: "sound", label: "Sound Studio", icon: Music, group: "Post", needsProject: true },
  { id: "timeline", label: "Timeline Editor", icon: Film, group: "Post", needsProject: true },
  { id: "prompts", label: "Prompt Studio", icon: Aperture, group: "Post", needsProject: true },
  { id: "retention", label: "Retention Engine", icon: Gauge, group: "Post", needsProject: true },
  { id: "review", label: "Quality Review", icon: ShieldCheck, group: "Post", needsProject: true },
  { id: "knowledge", label: "Knowledge Base", icon: BookOpen, group: "Library" },
  { id: "assets", label: "Asset Library", icon: FolderOpen, group: "Library", needsProject: true },
  { id: "export", label: "Export", icon: Download, group: "Library", needsProject: true },
  { id: "settings", label: "Settings", icon: Settings, group: "Library" },
];

export function Sidebar() {
  const { view, setView, project, leftCollapsed } = useStudio();
  const groups = Array.from(new Set(NAV.map((n) => n.group)));
  return (
    <nav aria-label="Workspaces" className={cn("shrink-0 bg-studio-panel border-r border-studio-border flex flex-col transition-all", leftCollapsed ? "w-12" : "w-52")}>
      <div className="h-12 flex items-center gap-2 px-3 border-b border-studio-border">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-blue-600 flex items-center justify-center shrink-0 shadow-lg shadow-violet-900/40">
          <Layers className="w-4 h-4 text-white" />
        </div>
        {!leftCollapsed && (
          <div className="leading-tight">
            <div className="text-[13px] font-bold tracking-tight text-white">CineForge AI</div>
            <div className="text-[9px] text-slate-500 uppercase tracking-widest">Virtual Production</div>
          </div>
        )}
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {groups.map((g) => (
          <div key={g} className="mb-2">
            {!leftCollapsed && <div className="px-3 py-1 text-[9px] uppercase tracking-[0.16em] text-slate-600 font-semibold">{g}</div>}
            {NAV.filter((n) => n.group === g).map((n) => {
              const disabled = n.needsProject && !project;
              const Icon = n.icon;
              return (
                <button key={n.id} disabled={disabled} onClick={() => setView(n.id)} title={disabled ? `${n.label} — open a project first` : n.label}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 h-8 text-xs transition-colors relative",
                    view === n.id ? "text-white bg-violet-600/15" : "text-slate-400 hover:text-slate-200 hover:bg-studio-hover",
                    disabled && "opacity-30 cursor-not-allowed hover:bg-transparent",
                  )}>
                  {view === n.id && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded bg-violet-500" />}
                  <Icon className={cn("w-4 h-4 shrink-0", view === n.id && "text-violet-400")} />
                  {!leftCollapsed && <span className="truncate">{n.label}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {!leftCollapsed && project && (
        <div className="p-3 border-t border-studio-border text-[10px] text-slate-500 flex items-center gap-1.5">
          <Clock className="w-3 h-3" /> Autosaved · v{project.shots.reduce((a, s) => a + s.version, 0)}
        </div>
      )}
      {!leftCollapsed && !project && (
        <div className="p-3 border-t border-studio-border text-[10px] text-slate-500 flex items-center gap-1.5">
          <Library className="w-3 h-3" /> No project open
        </div>
      )}
    </nav>
  );
}
