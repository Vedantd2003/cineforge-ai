"use client";
import dynamic from "next/dynamic";
import { useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { Inspector } from "@/components/Inspector";
import { BottomPanel } from "@/components/BottomPanel";
import { AssistantPanel, CommandPalette, Toasts } from "@/components/Overlays";
import { useStudio } from "@/lib/store";
import { Dashboard } from "@/views/Dashboard";
import { DirectorView } from "@/views/DirectorView";
import { StrategyView } from "@/views/StrategyView";
import { StoryboardView } from "@/views/StoryboardView";
import { ActionStudio } from "@/views/ActionStudio";
import { VisualBible } from "@/views/VisualBible";
import { StyleLibrary } from "@/views/StyleLibrary";
import { ReferenceAnalyzer } from "@/views/ReferenceAnalyzer";
import { MotionGraphics } from "@/views/MotionGraphics";
import { LightingColor } from "@/views/LightingColor";
import { ScriptStudio } from "@/views/ScriptStudio";
import { SoundStudio } from "@/views/SoundStudio";
import { TimelineEditor } from "@/views/TimelineEditor";
import { PromptStudio } from "@/views/PromptStudio";
import { RetentionEngine } from "@/views/RetentionEngine";
import { QualityReviewView } from "@/views/QualityReviewView";
import { KnowledgeBase } from "@/views/KnowledgeBase";
import { AssetLibrary } from "@/views/AssetLibrary";
import { ExportView } from "@/views/ExportView";
import { SettingsView } from "@/views/SettingsView";

const CameraStudio = dynamic(() => import("@/views/CameraStudio").then((m) => m.CameraStudio), {
  ssr: false,
  loading: () => <div className="p-6"><div className="skeleton h-[60vh] w-full" /></div>,
});

const VIEWS: Record<string, React.ComponentType> = {
  dashboard: Dashboard, director: DirectorView, strategy: StrategyView, storyboard: StoryboardView, camera: CameraStudio,
  action: ActionStudio, bible: VisualBible, styles: StyleLibrary, reference: ReferenceAnalyzer, motion: MotionGraphics,
  lighting: LightingColor, script: ScriptStudio, sound: SoundStudio, timeline: TimelineEditor, prompts: PromptStudio,
  retention: RetentionEngine, review: QualityReviewView, knowledge: KnowledgeBase, assets: AssetLibrary, export: ExportView,
  settings: SettingsView,
};

const SHOT_VIEWS = new Set(["storyboard", "camera", "action", "prompts", "timeline", "review", "lighting", "director"]);

export default function StudioPage() {
  const s = useStudio();
  useEffect(() => { s.bootstrap(); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); s.toggle("paletteOpen"); }
      else if (mod && e.key.toLowerCase() === "j") { e.preventDefault(); s.toggle("assistantOpen"); }
      else if (mod && e.key.toLowerCase() === "z" && !typing) { e.preventDefault(); e.shiftKey ? s.redo() : s.undo(); }
      else if (!typing && !mod && e.key === "[") s.toggle("leftCollapsed");
      else if (!typing && !mod && e.key === "]") s.toggle("rightCollapsed");
      else if (!typing && !mod && s.project && (e.key === "ArrowRight" || e.key === "ArrowLeft") && ["storyboard", "camera", "action", "prompts"].includes(s.view)) {
        const shots = s.project.shots;
        const i = shots.findIndex((x) => x.id === s.selectedShotId);
        const n = shots[Math.min(shots.length - 1, Math.max(0, i + (e.key === "ArrowRight" ? 1 : -1)))];
        if (n) s.selectShot(n.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [s.project, s.selectedShotId, s.view]);

  const View = VIEWS[s.view] ?? Dashboard;
  const showInspector = !!s.project && SHOT_VIEWS.has(s.view);

  return (
    <div className="h-screen flex flex-col">
      <TopBar />
      <div className="flex-1 flex min-h-0">
        <Sidebar />
        <main className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-auto bg-studio-bg"><View /></div>
          <BottomPanel />
        </main>
        {showInspector && <Inspector />}
      </div>
      <CommandPalette />
      <AssistantPanel />
      <Toasts />
    </div>
  );
}
