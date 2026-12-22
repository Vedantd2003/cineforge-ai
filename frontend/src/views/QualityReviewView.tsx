"use client";
import { RefreshCw, ShieldCheck, Wrench } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Badge, EmptyState, ViewHeader } from "@/components/ui";

export function QualityReviewView() {
  const s = useStudio();
  const p = s.project!;
  const review = p.quality_reviews[0];

  const runReview = () => s.mutate("Running AI Director quality audit", () => api.post<Project>(`/api/projects/${p.id}/review`), "Quality review updated");
  const applyFix = (idx: number) => review && s.mutate("Applying targeted fix", () => api.post<Project>(`/api/projects/${p.id}/review/apply-fix`, { review_id: review.id, issue_index: idx }), "Fix applied — re-run review to verify");

  if (!review) return <EmptyState icon={<ShieldCheck className="w-6 h-6" />} title="No quality review yet" body="Run the Quality Control Agent to audit continuity, camera motivation, pacing and visual variety."
    action={<button className="btn-primary" onClick={runReview}>Run Quality Review</button>} />;

  return (
    <div>
      <ViewHeader title="AI Director Quality Review" subtitle="Audits story clarity, camera motivation, continuity, pacing and visual variety. Fixes require re-review before being marked verified." icon={<ShieldCheck className="w-5 h-5" />}
        actions={<button className="btn-primary" onClick={runReview}><RefreshCw className="w-3.5 h-3.5" />Re-run review</button>} />
      <div className="p-5 space-y-5 max-w-6xl">
        <div className="panel p-5 flex flex-wrap items-center gap-6">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 flex flex-col items-center justify-center">
            <span className="text-2xl font-black text-white">{review.overall_score}</span>
            <span className="text-[9px] uppercase text-violet-100">QC Score</span>
          </div>
          <div className="flex-1 min-w-[240px]">
            <div className="text-sm font-semibold text-white">Director's Production Assessment</div>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">{review.summary}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {Object.entries(review.metrics || {}).map(([k, v]) => (
            <div key={k} className="panel p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">{k.replace(/_/g, " ")}</div>
              <div className="text-lg font-bold text-white mt-0.5">{v}</div>
              <div className="h-1 bg-studio-canvas rounded mt-1.5"><div className="h-full bg-violet-500 rounded" style={{ width: `${v}%` }} /></div>
            </div>
          ))}
        </div>

        <section className="space-y-2.5">
          <div className="section-title">Timestamped issues & recommended fixes ({review.issues.length})</div>
          {review.issues.map((iss, i) => (
            <div key={iss.id} className="panel p-4 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 flex-1 min-w-[260px]">
                <div className="flex items-center gap-2">
                  <Badge tone={iss.severity === "high" ? "rose" : iss.severity === "medium" ? "amber" : "blue"}>{iss.severity}</Badge>
                  <Badge tone="violet">Shot {iss.shot_number} · {iss.timestamp}</Badge>
                  <span className="text-xs font-semibold text-white">{iss.category}</span>
                  {iss.status === "applied_pending_review" && <Badge tone="cyan">Applied — re-run review to verify</Badge>}
                </div>
                <p className="text-xs text-slate-300">{iss.explanation}</p>
                <p className="text-[11px] text-emerald-300/90">Recommended fix: {iss.recommended_fix}</p>
              </div>
              <button className="btn-primary h-8" disabled={iss.status === "applied_pending_review"} onClick={() => applyFix(i)}>
                <Wrench className="w-3.5 h-3.5" />{iss.status === "applied_pending_review" ? "Pending re-review" : "Apply Fix"}
              </button>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
