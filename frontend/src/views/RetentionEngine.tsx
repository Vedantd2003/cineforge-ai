"use client";
import { Gauge } from "lucide-react";
import { useStudio } from "@/lib/store";
import { Badge, EmptyState, ViewHeader } from "@/components/ui";

export function RetentionEngine() {
  const { project } = useStudio();
  const plan = project?.retention_plan;
  if (!plan?.curve?.length) return <EmptyState icon={<Gauge className="w-6 h-6" />} title="No retention plan yet" body="Direct the project to generate a heuristic engagement curve and timestamped recommendations." />;

  const pts = plan.curve as any[];
  const W = 720, H = 180;
  const coords = pts.map((pt, i) => {
    const x = 30 + (i / Math.max(1, pts.length - 1)) * (W - 60);
    const y = H - 25 - ((pt.heuristic_score - 50) / 50) * (H - 45);
    return { x, y, pt };
  });
  const polyline = coords.map((c) => `${c.x},${c.y}`).join(" ");

  return (
    <div>
      <ViewHeader title="Audience Psychology & Retention Engine" subtitle={`Platform: ${plan.platform} — Hook, curiosity gap, pattern interrupts, rehooks & payoff.`} icon={<Gauge className="w-5 h-5" />}
        actions={<Badge tone="amber">HEURISTIC MODEL</Badge>} />
      <div className="p-5 space-y-5 max-w-6xl">
        <div className="text-xs text-amber-300/90 bg-amber-950/20 border border-amber-900/60 rounded-lg px-4 py-2.5">
          ℹ {plan.disclaimer}
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[["First-frame impact", plan.first_frame_impact], ["Hook strength", plan.hook_strength], ["Loop potential", plan.loop_potential]].map(([k, v]) => (
            <div key={String(k)} className="panel p-4">
              <div className="label">{k}</div>
              <div className="text-2xl font-bold text-white">{v}<span className="text-xs text-slate-500">/100</span></div>
            </div>
          ))}
        </div>

        <div className="panel p-4">
          <div className="section-title mb-3">Predicted creative engagement curve (heuristic)</div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48 bg-studio-canvas rounded border border-studio-border">
            <polyline fill="none" stroke="#8B5CF6" strokeWidth="3" points={polyline} />
            {coords.map(({ x, y, pt }, i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="5" fill="#3B82F6" stroke="#fff" strokeWidth="1.5" />
                <text x={x} y={y - 10} textAnchor="middle" fill="#E2E8F0" fontSize="10">{pt.heuristic_score}</text>
                <text x={x} y={H - 8} textAnchor="middle" fill="#94A3B8" fontSize="9">S{pt.shot_number} {pt.beat}</text>
              </g>
            ))}
          </svg>
        </div>

        <div className="panel p-4 space-y-2">
          <div className="section-title">Timestamped director recommendations</div>
          {(plan.recommendations || []).map((r: string, i: number) => (
            <div key={i} className="text-xs text-slate-300 bg-studio-canvas p-2.5 rounded border border-studio-border">{r}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
