"use client";
import { useEffect, useState } from "react";
import { Lightbulb, Save } from "lucide-react";
import { api } from "@/lib/api";
import { useSelectedShot, useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Slider, Swatches, Toggle, ViewHeader, cn } from "@/components/ui";

export function LightingColor() {
  const s = useStudio();
  const p = s.project!;
  const shot = useSelectedShot() ?? p.shots[0];
  const [lc, setLc] = useState<Record<string, any>>(p.lighting_color || {});
  const [beforeAfter, setBeforeAfter] = useState(false);

  useEffect(() => { setLc(structuredClone(p.lighting_color || {})); }, [p.id]);

  const grade = lc.grade || { exposure: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0, highlights: 0, shadows: 0, midtones: 0, film_grain: 15, vignette: 20, highlight_rolloff: 50 };
  const upGrade = (k: string, v: number) => setLc({ ...lc, grade: { ...grade, [k]: v } });
  const save = () => s.mutate("Saving lighting & color grade", () => api.patch<Project>(`/api/projects/${p.id}`, { lighting_color_json: lc }), "Lighting & color saved");

  const filterCss = beforeAfter ? "none" : `brightness(${1 + grade.exposure * 0.25}) contrast(${1 + grade.contrast / 100}) saturate(${1 + grade.saturation / 100}) hue-rotate(${grade.tint * 0.6}deg) sepia(${Math.max(0, grade.temperature) / 160})`;

  return (
    <div>
      <ViewHeader title="Lighting & Color Grading Studio" subtitle="18 cinematic lighting setups, color grading controls, before/after preview and project color script." icon={<Lightbulb className="w-5 h-5" />}
        actions={<>
          <div className="w-40"><Toggle label="Show Original (Before)" checked={beforeAfter} onChange={setBeforeAfter} /></div>
          <button className="btn-primary" onClick={save}><Save className="w-3.5 h-3.5" />Save grade</button>
        </>} />
      <div className="p-5 space-y-5 max-w-7xl">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4">
          <div className="panel p-4 space-y-3">
            <div className="aspect-video bg-black rounded overflow-hidden relative">
              {shot?.thumbnail_url && <img src={shot.thumbnail_url} alt="" className="w-full h-full object-cover transition-all" style={{ filter: filterCss }} />}
              <div className="absolute inset-0 pointer-events-none" style={{ boxShadow: `inset 0 0 ${grade.vignette * 2}px rgba(0,0,0,0.85)` }} />
              <span className="absolute top-2 left-2 chip bg-black/80 text-white">{beforeAfter ? "ORIGINAL (BEFORE)" : "GRADED (AFTER)"} · {lc.active_preset || "custom"}</span>
            </div>
            <div>
              <div className="section-title mb-2">Lighting presets (18)</div>
              <div className="flex flex-wrap gap-1.5">
                {(s.library?.lighting_presets || []).map((lp) => (
                  <button key={lp.id} onClick={() => setLc({ ...lc, active_preset: lp.id })} title={lp.notes}
                    className={cn("btn h-7 text-[11px]", lc.active_preset === lp.id && "border-violet-500 bg-violet-950/40 text-violet-200")}>{lp.name}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel p-4 space-y-3">
            <div className="section-title">Color grading</div>
            <Slider label="Exposure" value={grade.exposure} min={-2} max={2} step={0.1} onChange={(v) => upGrade("exposure", v)} />
            <Slider label="Contrast" value={grade.contrast} min={-50} max={80} onChange={(v) => upGrade("contrast", v)} />
            <Slider label="Saturation" value={grade.saturation} min={-80} max={80} onChange={(v) => upGrade("saturation", v)} />
            <Slider label="Temperature" value={grade.temperature} min={-50} max={50} onChange={(v) => upGrade("temperature", v)} />
            <Slider label="Tint" value={grade.tint} min={-50} max={50} onChange={(v) => upGrade("tint", v)} />
            <Slider label="Highlights" value={grade.highlights} min={-50} max={50} onChange={(v) => upGrade("highlights", v)} />
            <Slider label="Shadows" value={grade.shadows} min={-50} max={50} onChange={(v) => upGrade("shadows", v)} />
            <Slider label="Film grain" value={grade.film_grain} min={0} max={100} suffix="%" onChange={(v) => upGrade("film_grain", v)} />
            <Slider label="Vignette" value={grade.vignette} min={0} max={100} suffix="%" onChange={(v) => upGrade("vignette", v)} />
          </div>
        </div>

        <section className="panel p-4">
          <div className="section-title mb-3">Project color script — palette progression across shots</div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
            {(lc.color_script || p.shots).map((cs: any, i: number) => (
              <div key={i} className="panel p-2.5 bg-studio-canvas space-y-1.5">
                <div className="text-[11px] font-semibold text-white">S{cs.shot_number} · {cs.title}</div>
                <Swatches colors={cs.swatches || cs.color_palette || []} size={18} />
                <div className="text-[10px] text-slate-500">{cs.mood} · {cs.color_temp_k || 5000}K</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
