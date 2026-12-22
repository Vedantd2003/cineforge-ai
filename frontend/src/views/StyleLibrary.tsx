"use client";
import { useState } from "react";
import { Blend, Check, Palette, Plus, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, Field, Modal, Slider, Swatches, Toggle, ViewHeader, cn } from "@/components/ui";

export function StyleLibrary() {
  const s = useStudio();
  const p = s.project;
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [blendOpen, setBlendOpen] = useState(false);
  const [blendA, setBlendA] = useState("spider-verse-comic");
  const [blendB, setBlendB] = useState("arcane-painterly");
  const [blendW, setBlendW] = useState(50);
  const [sv, setSv] = useState<Record<string, any>>(p?.spiderverse_settings || s.library?.spiderverse_defaults || {});

  const cats = ["All", ...Array.from(new Set(s.styles.map((x) => x.category)))];
  const filtered = s.styles.filter((x) => (cat === "All" || x.category === cat) && (x.name + x.category + JSON.stringify(x.config)).toLowerCase().includes(q.toLowerCase()));
  const activeSlug = p?.settings?.visual_style;

  const applyStyle = (slug: string) => p && s.mutate("Applying visual style", () => api.patch<Project>(`/api/projects/${p.id}`, { settings: { visual_style: slug } }), `Style set to ${slug}`);

  const saveSpiderVerse = () => p && s.mutate("Saving Spider-Verse engine", () => api.patch<Project>(`/api/projects/${p.id}`, { spiderverse_settings: sv }), "Spider-Verse preset saved");

  const doBlend = async () => {
    const r = await s.run("Blending styles", () => api.post("/api/styles/blend", { a: blendA, b: blendB, weight: blendW / 100 }), "Blended custom style created");
    if (r) { await s.refreshStyles(); setBlendOpen(false); }
  };

  return (
    <div>
      <ViewHeader title="Visual Style Library & Spider-Verse Engine" subtitle={`${s.styles.length} editable cinematic & animation presets`} icon={<Palette className="w-5 h-5" />}
        actions={<>
          <input className="input w-48" placeholder="Search styles…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn" onClick={() => setBlendOpen(true)}><Blend className="w-3.5 h-3.5" />Blend styles</button>
        </>} />
      <div className="p-5 space-y-6 max-w-7xl">
        {p && (
          <section className="panel p-4 border-violet-800/60 bg-gradient-to-r from-violet-950/30 to-studio-panel">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-violet-400" />Spider-Verse Graphic-Novel Cinematic Engine</h2>
                <p className="text-[11px] text-slate-400">Decouples stepped character animation (on 2s) from smooth 24fps camera motion. Tune effect intensity selectively.</p>
              </div>
              <button className="btn-primary h-7" onClick={saveSpiderVerse}>Save engine controls</button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Slider label="Halftone shading" value={sv.halftone_shading ?? 45} onChange={(v) => setSv({ ...sv, halftone_shading: v })} />
              <Slider label="Cross-hatching" value={sv.cross_hatching ?? 35} onChange={(v) => setSv({ ...sv, cross_hatching: v })} />
              <Slider label="Ink outlines" value={sv.ink_outlines ?? 65} onChange={(v) => setSv({ ...sv, ink_outlines: v })} />
              <Slider label="Chromatic offset" value={sv.chromatic_misregistration ?? 30} onChange={(v) => setSv({ ...sv, chromatic_misregistration: v })} />
              <Slider label="Graphic speed lines" value={sv.graphic_speed_lines ?? 55} onChange={(v) => setSv({ ...sv, graphic_speed_lines: v })} />
              <Slider label="Impact frames" value={sv.impact_frames ?? 70} onChange={(v) => setSv({ ...sv, impact_frames: v })} />
              <Slider label="Animated line boil" value={sv.animated_line_boil ?? 25} onChange={(v) => setSv({ ...sv, animated_line_boil: v })} />
              <Slider label="Smear frames" value={sv.smear_frames ?? 40} onChange={(v) => setSv({ ...sv, smear_frames: v })} />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3 pt-3 border-t border-studio-border">
              <Toggle label="Animation on 2s (stepped)" checked={!!sv.frame_stepping_twos} onChange={(v) => setSv({ ...sv, frame_stepping_twos: v })} />
              <Toggle label="Decoupled smooth camera" checked={!!sv.camera_smooth_decoupled} onChange={(v) => setSv({ ...sv, camera_smooth_decoupled: v })} />
              <Toggle label="Comic panel transitions" checked={!!sv.comic_panel_transitions} onChange={(v) => setSv({ ...sv, comic_panel_transitions: v })} />
              <Toggle label="Freeze-frame callouts" checked={!!sv.freeze_frame_callouts} onChange={(v) => setSv({ ...sv, freeze_frame_callouts: v })} />
            </div>
          </section>
        )}

        <div className="flex flex-wrap gap-1.5">
          {cats.map((c) => <button key={c} onClick={() => setCat(c)} className={cn("btn h-7", cat === c && "border-violet-500 text-violet-200 bg-violet-950/40")}>{c}</button>)}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((st) => (
            <article key={st.id} className={cn("panel p-4 flex flex-col gap-2", activeSlug === st.slug && "border-violet-500")}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">{st.name}</h3>
                  <Badge tone={st.is_builtin ? "slate" : "cyan"}>{st.category}</Badge>
                </div>
                <Swatches colors={st.config.color_palette || []} />
              </div>
              <p className="text-xs text-slate-400">{st.config.rendering_style}</p>
              <dl className="text-[11px] space-y-1 text-slate-400 flex-1">
                <div><b className="text-slate-500">Lighting:</b> {st.config.lighting}</div>
                <div><b className="text-slate-500">Camera:</b> {st.config.camera_behavior}</div>
                <div><b className="text-slate-500">Motion:</b> {st.config.motion_behavior}</div>
                <div><b className="text-slate-500">VFX:</b> {st.config.vfx_language}</div>
                <div><b className="text-rose-400/80">Avoid:</b> {st.config.negative_constraints}</div>
              </dl>
              {p && (
                <button className={activeSlug === st.slug ? "btn h-7 text-emerald-300 border-emerald-800" : "btn-primary h-7"} onClick={() => applyStyle(st.slug)}>
                  {activeSlug === st.slug ? <><Check className="w-3.5 h-3.5" />Active project style</> : <><Plus className="w-3.5 h-3.5" />Apply to project</>}
                </button>
              )}
            </article>
          ))}
        </div>
      </div>

      <Modal open={blendOpen} onClose={() => setBlendOpen(false)} title="Blend two visual styles">
        <div className="space-y-3">
          <Field label="Style A"><select className="input" value={blendA} onChange={(e) => setBlendA(e.target.value)}>{s.styles.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</select></Field>
          <Field label="Style B"><select className="input" value={blendB} onChange={(e) => setBlendB(e.target.value)}>{s.styles.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</select></Field>
          <Slider label="Blend weight toward Style B" value={blendW} suffix="%" onChange={setBlendW} />
          <div className="flex justify-end gap-2 pt-2"><button className="btn" onClick={() => setBlendOpen(false)}>Cancel</button><button className="btn-primary" onClick={doBlend}>Create blended style</button></div>
        </div>
      </Modal>
    </div>
  );
}
