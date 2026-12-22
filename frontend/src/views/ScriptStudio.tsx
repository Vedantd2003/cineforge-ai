"use client";
import { useEffect, useState } from "react";
import { Mic, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, Field, Select, Toggle, ViewHeader } from "@/components/ui";

export function ScriptStudio() {
  const s = useStudio();
  const p = s.project!;
  const plan = p.script_plan || { beats: [], script_text: p.script_text, language: "English" };
  const [text, setText] = useState(plan.script_text || p.script_text || "");
  const [lang, setLang] = useState(plan.language || "English");
  const [retime, setRetime] = useState(true);

  useEffect(() => { setText(p.script_plan?.script_text || p.script_text || ""); }, [p.id, p.script_text]);

  const realign = () => s.mutate("Realigning narration & shot timing", () => api.post<Project>(`/api/projects/${p.id}/script/realign`, { script_text: text, retime_shots: retime, language: lang }), "Narration realigned (approved shots preserved)");

  return (
    <div>
      <ViewHeader title="Script & Voice-Over Studio" subtitle="Multilingual narration-driven visual planning — replaces VO without rebuilding approved visuals." icon={<Mic className="w-5 h-5" />}
        actions={<button className="btn-primary" onClick={realign}><RefreshCw className="w-3.5 h-3.5" />Realign timeline to VO</button>} />
      <div className="p-5 space-y-5 max-w-6xl">
        <div className="panel p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <Field label="Narration language"><Select value={lang} options={["English", "Hindi", "Marathi", "Spanish", "French", "Japanese"]} onChange={setLang} /></Field>
            <div className="md:col-span-2"><Toggle label="Automatically recalculate unlocked shot timing to match new VO duration" checked={retime} onChange={setRetime} /></div>
          </div>
          <Field label="Narration / voice-over script">
            <textarea className="textarea font-mono" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write or paste narration sentences…" />
          </Field>
        </div>

        <section className="space-y-2.5">
          <div className="section-title">Sentence-by-sentence visual storytelling planner ({(plan.beats || []).length} beats)</div>
          {(plan.beats || []).map((b: any) => (
            <div key={b.id} className="panel p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium text-white">“{b.sentence}”</div>
                <div className="flex items-center gap-1.5">
                  <Badge tone="violet">Shot {b.linked_shot}</Badge>
                  <Badge tone="blue">{b.emotional_beat}</Badge>
                  <span className="font-mono text-[11px] text-slate-500">{b.start_time}s · {b.duration}s</span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px] pt-2 border-t border-studio-border">
                <div className="panel p-2 bg-studio-canvas"><div className="label">Literal visual</div><div className="text-slate-400">{b.literal_visual}</div></div>
                <div className="panel p-2 bg-studio-canvas"><div className="label">Metaphorical visual</div><div className="text-violet-300">{b.metaphorical_visual}</div></div>
                <div className="panel p-2 bg-studio-canvas"><div className="label">Cinematic visual</div><div className="text-slate-300">{b.cinematic_visual}</div></div>
                <div className="panel p-2 bg-studio-canvas"><div className="label">Motion graphics alt</div><div className="text-cyan-300">{b.motion_graphics_alt}</div></div>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
