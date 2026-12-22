"use client";
import { FolderOpen, Trash2, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, EmptyState, ViewHeader } from "@/components/ui";

export function AssetLibrary() {
  const s = useStudio();
  const p = s.project!;

  const upload = async (f: File) => {
    await s.mutate(`Uploading ${f.name}`, () => api.upload<Project>(`/api/projects/${p.id}/assets`, f), "Asset stored locally");
  };

  return (
    <div>
      <ViewHeader title="Project Asset Library" subtitle="Local-only secure storage for reference images, footage, voice-overs, music, subtitles, logos & LUTs." icon={<FolderOpen className="w-5 h-5" />}
        actions={<label className="btn-primary cursor-pointer"><Upload className="w-3.5 h-3.5" />Upload asset
          <input type="file" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>} />
      <div className="p-5 max-w-6xl">
        {!p.assets.length ? (
          <EmptyState icon={<FolderOpen className="w-6 h-6" />} title="No uploaded assets" body="Upload character references, product shots, brand logos, voice-overs, music tracks, subtitles (.srt/.vtt) or LUTs (.cube). Files stay local unless you explicitly consent to external upload." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {p.assets.map((a) => (
              <div key={a.id} className="panel p-3 flex flex-col gap-2">
                {a.asset_type === "image" && <img src={a.public_url} alt={a.filename} className="w-full aspect-video object-cover rounded bg-black" />}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{a.filename}</div>
                    <div className="flex gap-1.5 mt-1">
                      <Badge tone="violet">{a.asset_type}</Badge>
                      <Badge tone="emerald">local-only</Badge>
                      <span className="text-[10px] text-slate-500">{(a.size_bytes / 1024).toFixed(1)} KB</span>
                    </div>
                  </div>
                  <button className="btn-danger h-7 w-7 px-0" onClick={() => s.mutate("Deleting asset", () => api.del<Project>(`/api/assets/${a.id}`), "Asset deleted")}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
