"use client";
import { useEffect, useState } from "react";
import { Save, Swords } from "lucide-react";
import { api } from "@/lib/api";
import { useSelectedShot, useStudio } from "@/lib/store";
import type { ActionBeat, Project } from "@/lib/types";
import { Badge, EmptyState, Field, ViewHeader } from "@/components/ui";

export function ActionStudio() {
  const s = useStudio();
  const shot = useSelectedShot();
  const project = s.project!;
  const [beats, setBeats] = useState<ActionBeat[]>([]);

  useEffect(() => { setBeats(shot ? structuredClone(shot.action_beats_json || []) : []); }, [shot?.id, shot?.version]);
  if (!shot) return <EmptyState icon={<Swords className="w-6 h-6" />} title="No shot selected" body="Select a shot to choreograph its 11 physical movement beats." />;

  const up = (idx: number, k: keyof ActionBeat, v: any) => setBeats((b) => b.map((item, i) => i === idx ? { ...item, [k]: v } : item));
  const save = () => s.mutate("Saving action choreography", () => api.patch<Project>(`/api/shots/${shot.id}`, { action_beats_json: beats, change_note: "Action choreography updated" }), "Choreography saved");

  return (
    <div>
      <ViewHeader title="Action Choreography Studio" subtitle={`Shot ${shot.shot_number} (${shot.title}) — 11-beat physical momentum, weight, anticipation and follow-through.`} icon={<Swords className="w-5 h-5" />}
        actions={<>
          <select className="input h-8 w-52" value={shot.id} onChange={(e) => s.selectShot(e.target.value)}>
            {project.shots.map((sh) => <option key={sh.id} value={sh.id}>Shot {sh.shot_number} — {sh.title}</option>)}
          </select>
          <button className="btn-primary" disabled={shot.is_locked} onClick={save}><Save className="w-3.5 h-3.5" />Save beats</button>
        </>} />
      <div className="p-5 space-y-3 max-w-6xl">
        {beats.map((b, i) => (
          <div key={b.step} className="panel p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Badge tone="violet">{String(b.step).padStart(2, "0")}</Badge>
                <span className="text-sm font-semibold text-white">{b.beat}</span>
              </div>
              <span className="font-mono text-[11px] text-slate-500">+{b.start_offset}s · {b.duration}s</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Field label="Pose & blocking"><input className="input" value={b.pose} onChange={(e) => up(i, "pose", e.target.value)} /></Field>
              <Field label="Weight distribution"><input className="input" value={b.weight_distribution} onChange={(e) => up(i, "weight_distribution", e.target.value)} /></Field>
              <Field label="Motion arc"><input className="input" value={b.motion_arc} onChange={(e) => up(i, "motion_arc", e.target.value)} /></Field>
              <Field label="Speed / acceleration"><input className="input" value={b.speed_curve} onChange={(e) => up(i, "speed_curve", e.target.value)} /></Field>
              <Field label="Camera sync"><input className="input" value={b.camera_sync} onChange={(e) => up(i, "camera_sync", e.target.value)} /></Field>
              <Field label="Secondary motion"><input className="input" value={b.secondary_motion} onChange={(e) => up(i, "secondary_motion", e.target.value)} /></Field>
              <Field label="VFX cue"><input className="input" value={b.vfx_cue} onChange={(e) => up(i, "vfx_cue", e.target.value)} /></Field>
              <Field label="Sound cue"><input className="input" value={b.sound_cue} onChange={(e) => up(i, "sound_cue", e.target.value)} /></Field>
              <Field label="Duration (s)"><input type="number" step={0.1} min={0.1} className="input" value={b.duration} onChange={(e) => up(i, "duration", parseFloat(e.target.value) || 0.2)} /></Field>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
