"use client";
import { useEffect, useState } from "react";
import { Lock, Unlock, Sparkles, Check, X as XIcon } from "lucide-react";
import { api } from "@/lib/api";
import { useSelectedShot, useStudio } from "@/lib/store";
import type { Project, Shot } from "@/lib/types";
import { Badge, Field, Select, Swatches, cn } from "./ui";

const TABS = ["Shot", "Camera", "Light", "Anim", "VFX", "Sound", "AI"] as const;

export function Inspector() {
  const shot = useSelectedShot();
  const { library, mutate, rightCollapsed } = useStudio();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Shot");
  const [draft, setDraft] = useState<Partial<Shot>>({});

  useEffect(() => setDraft({}), [shot?.id, shot?.version]);
  if (rightCollapsed) return null;

  const v = <K extends keyof Shot>(k: K): Shot[K] => ((draft[k] ?? shot?.[k]) as Shot[K]);
  const set = (k: keyof Shot, val: any) => setDraft((d) => ({ ...d, [k]: val }));
  const dirty = Object.keys(draft).length > 0;
  const save = () => shot && mutate("Saving shot", () => api.patch<Project>(`/api/shots/${shot.id}`, { ...draft, change_note: `Inspector edit: ${Object.keys(draft).join(", ")}` }), "Shot updated");
  const locked = !!shot?.is_locked;

  return (
    <aside aria-label="Inspector" className="w-80 shrink-0 bg-studio-panel border-l border-studio-border flex flex-col">
      <div className="h-10 flex items-center justify-between px-3 border-b border-studio-border">
        <span className="section-title">Inspector</span>
        {shot && <Badge tone="violet">SHOT {shot.shot_number} · v{shot.version}</Badge>}
      </div>
      {!shot ? (
        <div className="p-6 text-xs text-slate-500 text-center">Select a shot to inspect camera, lens, lighting, animation, VFX and sound properties.</div>
      ) : (
        <>
          <div className="flex border-b border-studio-border px-1" role="tablist">
            {TABS.map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={cn("flex-1 h-8 text-[11px] font-medium border-b-2 -mb-px", tab === t ? "border-violet-500 text-white" : "border-transparent text-slate-500 hover:text-slate-300")}>{t}</button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {locked && <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-900 rounded p-2 flex gap-2"><Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" /> This shot is locked. Unlock to edit — AI regeneration will preserve it.</div>}
            <fieldset disabled={locked} className="space-y-3">
              {tab === "Shot" && (
                <>
                  <img src={shot.thumbnail_url} alt={`Shot ${shot.shot_number} keyframe`} className="w-full rounded border border-studio-border aspect-video object-cover bg-black" />
                  <Field label="Title"><input className="input" value={v("title")} onChange={(e) => set("title", e.target.value)} /></Field>
                  <Field label="Purpose"><input className="input" value={v("purpose")} onChange={(e) => set("purpose", e.target.value)} /></Field>
                  <Field label="Description"><textarea className="textarea" rows={3} value={v("description")} onChange={(e) => set("description", e.target.value)} /></Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Duration (s)"><input type="number" step={0.1} min={0.5} className="input" value={v("duration")} onChange={(e) => set("duration", parseFloat(e.target.value) || 1)} /></Field>
                    <Field label="Mood"><input className="input" value={v("mood")} onChange={(e) => set("mood", e.target.value)} /></Field>
                  </div>
                  <Field label="Character action"><textarea className="textarea" rows={3} value={v("character_action")} onChange={(e) => set("character_action", e.target.value)} /></Field>
                  <Field label="Transition out"><Select value={v("transition")} options={library?.transitions ?? []} onChange={(x) => set("transition", x)} /></Field>
                  <Field label="Continuity notes"><textarea className="textarea" rows={2} value={v("continuity_notes")} onChange={(e) => set("continuity_notes", e.target.value)} /></Field>
                </>
              )}
              {tab === "Camera" && (
                <>
                  <Field label="Shot size"><Select value={v("shot_size")} options={library?.shot_sizes ?? []} onChange={(x) => set("shot_size", x)} /></Field>
                  <Field label="Camera angle"><Select value={v("camera_angle")} options={library?.camera_angles ?? []} onChange={(x) => set("camera_angle", x)} /></Field>
                  <Field label="Lens" hint={library?.lenses.find((l) => l.focal === v("lens"))?.effect}>
                    <Select value={v("lens")} options={library?.lenses.map((l) => l.focal) ?? []} onChange={(x) => set("lens", x)} />
                  </Field>
                  <Field label="Camera movement"><Select value={v("camera_movement")} options={library?.camera_movements ?? []} onChange={(x) => set("camera_movement", x)} /></Field>
                  <Field label="Composition"><Select value={v("composition")} options={library?.compositions ?? []} onChange={(x) => set("composition", x)} /></Field>
                  <div className="panel p-2.5 space-y-1.5 bg-studio-canvas">
                    <div className="section-title mb-1">Director rationale</div>
                    {Object.entries(shot.camera_rationale || {}).map(([k, val]) => (
                      <div key={k} className="text-[11px]"><span className="text-violet-300">{k.replace(/_/g, " ")}:</span> <span className="text-slate-400">{val}</span></div>
                    ))}
                  </div>
                </>
              )}
              {tab === "Light" && (
                <>
                  <Field label="Lighting"><textarea className="textarea" rows={3} value={v("lighting")} onChange={(e) => set("lighting", e.target.value)} /></Field>
                  <Field label="Color palette">
                    <div className="flex gap-1.5">
                      {(v("color_palette") as string[]).map((c, i) => (
                        <input key={i} type="color" value={c} aria-label={`Palette color ${i + 1}`} className="w-9 h-8 rounded bg-transparent border border-studio-border cursor-pointer"
                          onChange={(e) => { const arr = [...(v("color_palette") as string[])]; arr[i] = e.target.value; set("color_palette", arr); }} />
                      ))}
                    </div>
                  </Field>
                  <div className="flex flex-wrap gap-1">
                    {library?.lighting_presets.slice(0, 18).map((lp) => (
                      <button key={lp.id} type="button" className="btn h-6 px-2 text-[10px]" title={lp.notes} onClick={() => set("lighting", `${lp.name}: ${lp.notes}`)}>{lp.name}</button>
                    ))}
                  </div>
                </>
              )}
              {tab === "Anim" && (
                <>
                  <Field label="Animation direction"><textarea className="textarea" rows={4} value={v("animation_direction")} onChange={(e) => set("animation_direction", e.target.value)} /></Field>
                  <div className="text-[11px] text-slate-500">{shot.action_beats_json.length} choreography beats — edit them in Action Studio.</div>
                </>
              )}
              {tab === "VFX" && <Field label="VFX" hint="Story-motivated effects only. One primary focal effect per shot is usually best."><textarea className="textarea" rows={5} value={v("vfx")} onChange={(e) => set("vfx", e.target.value)} /></Field>}
              {tab === "Sound" && <Field label="Sound design"><textarea className="textarea" rows={5} value={v("sound")} onChange={(e) => set("sound", e.target.value)} /></Field>}
            </fieldset>
            {tab === "AI" && <AiSuggestions shot={shot} />}
          </div>
          <div className="p-2.5 border-t border-studio-border flex gap-1.5">
            <button className="btn-primary flex-1" disabled={!dirty || locked} onClick={save}>Save changes</button>
            <button className="btn" disabled={!dirty} onClick={() => setDraft({})}>Revert</button>
            <button className="btn w-8 px-0" title={locked ? "Unlock" : "Lock"} aria-label={locked ? "Unlock shot" : "Lock shot"}
              onClick={() => mutate("Updating lock", () => api.patch<Project>(`/api/shots/${shot.id}`, { is_locked: !locked }))}>
              {locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            </button>
          </div>
        </>
      )}
    </aside>
  );
}

function AiSuggestions({ shot }: { shot: Shot }) {
  const { project, mutate, provider } = useStudio();
  const suggestions = [
    "Make this shot more cinematic",
    "Replace the movement with a tracking shot",
    "Add a dramatic comic-book impact frame",
    "Make the lighting darker and more mysterious",
    "Keep the same character but change the camera angle to low angle",
    "Reduce unnecessary animation",
    "Make this moment feel more emotional",
  ];
  const run = async (cmd: string) => {
    if (!project) return;
    const r = await useStudio.getState().run("AI Director refining shot", () =>
      api.post<{ project: Project; reply: string }>(`/api/projects/${project.id}/assistant`, { command: cmd, shot_id: shot.id, provider }));
    if (r) { useStudio.getState().setProject(r.project); useStudio.getState().toast(r.reply, "success"); }
  };
  return (
    <div className="space-y-2">
      <div className="section-title">Targeted AI refinements</div>
      <p className="text-[11px] text-slate-500">Each action modifies only Shot {shot.shot_number}, saves a new version, and regenerates its prompts and camera path.</p>
      {suggestions.map((s) => (
        <button key={s} disabled={shot.is_locked} onClick={() => run(s)} className="w-full text-left btn h-auto py-2 justify-start"><Sparkles className="w-3.5 h-3.5 text-violet-400 shrink-0" />{s}</button>
      ))}
      <div className="flex gap-1.5 pt-2">
        <button className="btn flex-1" onClick={() => mutate("Approving", () => api.patch<Project>(`/api/shots/${shot.id}`, { approval_status: "approved" }), "Approved")}><Check className="w-3.5 h-3.5 text-emerald-400" />Approve</button>
        <button className="btn flex-1" onClick={() => mutate("Rejecting", () => api.patch<Project>(`/api/shots/${shot.id}`, { approval_status: "rejected" }), "Marked rejected")}><XIcon className="w-3.5 h-3.5 text-rose-400" />Reject</button>
      </div>
      <div className="pt-2"><span className="label">Palette</span><Swatches colors={shot.color_palette} size={18} /></div>
    </div>
  );
}
