"use client";
import { create } from "zustand";
import { api } from "./api";
import type { Library, Project, ProjectSummary, StylePreset } from "./types";

export type ViewId =
  | "dashboard" | "director" | "strategy" | "storyboard" | "camera" | "action" | "bible" | "styles"
  | "reference" | "motion" | "lighting" | "script" | "sound" | "timeline" | "prompts" | "retention"
  | "review" | "knowledge" | "assets" | "export" | "settings";

export interface Toast { id: number; kind: "info" | "success" | "error"; text: string }

interface StudioState {
  view: ViewId;
  projects: ProjectSummary[];
  project: Project | null;
  selectedShotId: string | null;
  library: Library | null;
  styles: StylePreset[];
  busy: string | null;
  toasts: Toast[];
  provider: string;
  playhead: number;
  undoStack: Project[];
  redoStack: Project[];
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  bottomCollapsed: boolean;
  paletteOpen: boolean;
  assistantOpen: boolean;

  setView: (v: ViewId) => void;
  toast: (text: string, kind?: Toast["kind"]) => void;
  dismissToast: (id: number) => void;
  setProvider: (p: string) => void;
  setPlayhead: (t: number) => void;
  selectShot: (id: string | null) => void;
  toggle: (k: "leftCollapsed" | "rightCollapsed" | "bottomCollapsed" | "paletteOpen" | "assistantOpen", v?: boolean) => void;
  bootstrap: () => Promise<void>;
  refreshProjects: () => Promise<void>;
  openProject: (id: string) => Promise<void>;
  setProject: (p: Project, recordUndo?: boolean) => void;
  run: <T>(label: string, fn: () => Promise<T>, success?: string) => Promise<T | undefined>;
  mutate: (label: string, fn: () => Promise<Project>, success?: string) => Promise<Project | undefined>;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  refreshStyles: () => Promise<void>;
}

let toastId = 1;

export const useStudio = create<StudioState>((set, get) => ({
  view: "dashboard",
  projects: [],
  project: null,
  selectedShotId: null,
  library: null,
  styles: [],
  busy: null,
  toasts: [],
  provider: "demo",
  playhead: 0,
  undoStack: [],
  redoStack: [],
  leftCollapsed: false,
  rightCollapsed: false,
  bottomCollapsed: false,
  paletteOpen: false,
  assistantOpen: false,

  setView: (view) => set({ view }),
  toast: (text, kind = "info") => {
    const id = toastId++;
    set((s) => ({ toasts: [...s.toasts, { id, kind, text }] }));
    setTimeout(() => get().dismissToast(id), kind === "error" ? 7000 : 3800);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setProvider: (provider) => {
    localStorage.setItem("cineforge_provider", provider);
    set({ provider });
  },
  setPlayhead: (playhead) => set({ playhead: Math.max(0, playhead) }),
  selectShot: (selectedShotId) => set({ selectedShotId }),
  toggle: (k, v) => set((s) => ({ [k]: v === undefined ? !s[k] : v }) as any),

  bootstrap: async () => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("cineforge_provider") : null;
    if (saved) set({ provider: saved });
    try {
      const [library, styles] = await Promise.all([api.get<Library>("/api/library"), api.get<StylePreset[]>("/api/styles")]);
      set({ library, styles });
      await get().refreshProjects();
      const last = localStorage.getItem("cineforge_last_project");
      if (last && get().projects.some((p) => p.id === last)) await get().openProject(last);
    } catch (e: any) {
      get().toast(`Backend unreachable: ${e.message}. Start the API on port 8000.`, "error");
    }
  },
  refreshProjects: async () => set({ projects: await api.get<ProjectSummary[]>("/api/projects") }),
  refreshStyles: async () => set({ styles: await api.get<StylePreset[]>("/api/styles") }),
  openProject: async (id) => {
    const p = await api.get<Project>(`/api/projects/${id}`);
    localStorage.setItem("cineforge_last_project", id);
    set({ project: p, selectedShotId: p.shots[0]?.id ?? null, undoStack: [], redoStack: [], playhead: 0 });
  },
  setProject: (p, recordUndo = true) => {
    const prev = get().project;
    set((s) => ({
      project: p,
      undoStack: recordUndo && prev && prev.id === p.id ? [...s.undoStack.slice(-29), prev] : s.undoStack,
      redoStack: recordUndo ? [] : s.redoStack,
      selectedShotId: p.shots.some((x) => x.id === s.selectedShotId) ? s.selectedShotId : p.shots[0]?.id ?? null,
    }));
  },
  run: async (label, fn, success) => {
    set({ busy: label });
    try {
      const r = await fn();
      if (success) get().toast(success, "success");
      return r;
    } catch (e: any) {
      get().toast(e.message || String(e), "error");
      return undefined;
    } finally {
      set({ busy: null });
    }
  },
  mutate: async (label, fn, success) => {
    const p = await get().run(label, fn, success);
    if (p) {
      get().setProject(p);
      get().refreshProjects().catch(() => {});
    }
    return p;
  },
  // Undo/redo restores shot-level state via the versioned shot API (non-destructive).
  undo: async () => {
    const { undoStack, project } = get();
    const prev = undoStack[undoStack.length - 1];
    if (!prev || !project) return;
    await restoreShots(prev, project);
    const fresh = await api.get<Project>(`/api/projects/${project.id}`);
    set((s) => ({ project: fresh, undoStack: s.undoStack.slice(0, -1), redoStack: [...s.redoStack, project] }));
    get().toast("Undone", "info");
  },
  redo: async () => {
    const { redoStack, project } = get();
    const next = redoStack[redoStack.length - 1];
    if (!next || !project) return;
    await restoreShots(next, project);
    const fresh = await api.get<Project>(`/api/projects/${project.id}`);
    set((s) => ({ project: fresh, redoStack: s.redoStack.slice(0, -1), undoStack: [...s.undoStack, project] }));
    get().toast("Redone", "info");
  },
}));

const EDITABLE = ["title", "purpose", "description", "duration", "shot_size", "camera_angle", "lens", "camera_movement",
  "composition", "character_action", "lighting", "mood", "color_palette", "animation_direction", "vfx", "sound",
  "transition", "continuity_notes", "approval_status", "is_locked"] as const;

async function restoreShots(target: Project, current: Project) {
  const curMap = new Map(current.shots.map((s) => [s.id, s]));
  const order = target.shots.map((s) => s.id).filter((id) => curMap.has(id));
  for (const t of target.shots) {
    const c = curMap.get(t.id);
    if (!c) continue;
    const patch: Record<string, any> = {};
    for (const k of EDITABLE) if (JSON.stringify((t as any)[k]) !== JSON.stringify((c as any)[k])) patch[k] = (t as any)[k];
    if (Object.keys(patch).length) {
      if (c.is_locked && patch.is_locked === undefined) continue;
      if (c.is_locked) await api.patch(`/api/shots/${t.id}`, { is_locked: false });
      await api.patch(`/api/shots/${t.id}`, { ...patch, change_note: "Undo/redo" });
    }
  }
  if (order.join() !== current.shots.map((s) => s.id).filter((id) => order.includes(id)).join()) {
    await api.post(`/api/projects/${current.id}/shots/reorder`, { shot_ids: order });
  }
}

export const useSelectedShot = () =>
  useStudio((s) => s.project?.shots.find((x) => x.id === s.selectedShotId) ?? null);
