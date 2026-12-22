"use client";
import { useState } from "react";
import { Download, FileText, Film, Package } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, Field, Select, Toggle, ViewHeader } from "@/components/ui";

const FORMATS = [
  { id: "mp4", label: "MP4 Animatic Video (FFmpeg)", desc: "Renders storyboard frames with camera motion + temp audio into playable MP4.", group: "Video" },
  { id: "webm", label: "WebM Video (FFmpeg)", desc: "Web-optimized VP9/Opus animatic video.", group: "Video" },
  { id: "pdf_storyboard", label: "Storyboard PDF", desc: "Landscape visual storyboard cards with thumbnails, camera, lighting, VFX & sound.", group: "Production Docs" },
  { id: "pdf_brief", label: "Production Brief PDF", desc: "Complete 18-point creative strategy & director's brief.", group: "Production Docs" },
  { id: "csv_shotlist", label: "Shot List CSV", desc: "Spreadsheet-ready shot list with timing, lenses, movements and status.", group: "Data & Prompts" },
  { id: "json_project", label: "Project JSON", desc: "Complete structured CineForge project backup.", group: "Data & Prompts" },
  { id: "txt_prompts", label: "Prompt Collection (Markdown)", desc: "All 12 model-specific prompts for every shot.", group: "Data & Prompts" },
  { id: "srt", label: "Subtitles SRT", desc: "Timecoded SubRip subtitle file.", group: "Audio & Subtitles" },
  { id: "vtt", label: "Subtitles WebVTT", desc: "WebVTT subtitle track.", group: "Audio & Subtitles" },
  { id: "wav_audio", label: "Audio Guide WAV", desc: "Synthesized temp-track timing & impact cue guide.", group: "Audio & Subtitles" },
  { id: "json_camera", label: "3D Camera Setup JSON", desc: "Virtual Camera Studio keyframes, focal lengths and scene layout.", group: "Data & Prompts" },
  { id: "png_frames", label: "PNG Frames Pack (ZIP)", desc: "All start, main and end storyboard keyframe PNGs.", group: "Video" },
  { id: "project_archive", label: "Complete Project Archive (ZIP)", desc: "Bundled JSON, shotlist, prompts, subtitles, camera data & frames.", group: "Production Docs" },
];

export function ExportView() {
  const s = useStudio();
  const p = s.project!;
  const [preset, setPreset] = useState("youtube_16_9");
  const [fps, setFps] = useState(24);
  const [subs, setSubs] = useState(true);

  const runExport = async (fmt: string) => {
    const res = await s.run(`Exporting ${fmt}`, () => api.post<{ filename: string; download_url: string; size_bytes: number }>(`/api/projects/${p.id}/export`, {
      export_format: fmt, preset, fps, include_subtitles: subs,
    }), `Export ready: ${fmt}`);
    if (res) {
      s.setProject(await api.get<Project>(`/api/projects/${p.id}`), false);
      const a = document.createElement("a");
      a.href = res.download_url;
      a.download = res.filename;
      a.click();
    }
  };

  return (
    <div>
      <ViewHeader title="Export & Delivery Center" subtitle="Real file exports — PDFs, CSVs, JSONs, SRT/VTT, WAV audio guides, ZIP archives and FFmpeg MP4/WebM animatics." icon={<Download className="w-5 h-5" />} />
      <div className="p-5 space-y-5 max-w-6xl">
        <div className="panel p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <Field label="Delivery preset">
            <Select value={preset} options={["youtube_16_9", "instagram_reel_9_16", "youtube_shorts_9_16", "square_1_1", "cinematic_239", "custom"]} onChange={setPreset} />
          </Field>
          <Field label="Frame rate (FPS)">
            <Select value={String(fps)} options={["24", "25", "30", "60"]} onChange={(v) => setFps(parseInt(v))} />
          </Field>
          <Toggle label="Include subtitles in video export" checked={subs} onChange={setSubs} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {FORMATS.map((f) => (
            <div key={f.id} className="panel p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{f.label}</span>
                  <Badge tone={f.group === "Video" ? "violet" : f.group === "Production Docs" ? "blue" : "slate"}>{f.group}</Badge>
                </div>
                <p className="text-xs text-slate-400 mt-1">{f.desc}</p>
              </div>
              <button className="btn-primary h-8" disabled={!!s.busy} onClick={() => runExport(f.id)}>
                {f.group === "Video" ? <Film className="w-3.5 h-3.5" /> : f.id.includes("archive") ? <Package className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                Export & Download
              </button>
            </div>
          ))}
        </div>

        {p.exports.length > 0 && (
          <div className="panel p-4">
            <div className="section-title mb-2">Recent exports ({p.exports.length})</div>
            <ul className="divide-y divide-studio-border text-xs">
              {p.exports.map((ex) => (
                <li key={ex.id} className="py-2 flex items-center justify-between gap-3">
                  <span className="font-mono text-slate-200">{ex.filename}</span>
                  <div className="flex items-center gap-2">
                    <Badge tone="emerald">{ex.export_format}</Badge>
                    <a href={ex.download_url} download={ex.filename} className="btn h-6 text-[10px]"><Download className="w-3 h-3" />Download</a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
