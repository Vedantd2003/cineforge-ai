"use client";
import { clsx } from "clsx";
import { Loader2, X } from "lucide-react";
import type { ReactNode } from "react";

export const cn = (...a: any[]) => clsx(a);

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="block text-[10px] text-slate-500 mt-1 leading-snug">{hint}</span>}
    </label>
  );
}

export function Select({ value, options, onChange, disabled }: { value: string; options: string[]; onChange: (v: string) => void; disabled?: boolean }) {
  const opts = options.includes(value) || !value ? options : [value, ...options];
  return (
    <select className="input" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      {opts.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  );
}

export function Slider({ label, value, min = 0, max = 100, step = 1, onChange, suffix = "" }: {
  label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; suffix?: string;
}) {
  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="label mb-0">{label}</span>
        <span className="text-[10px] font-mono text-violet-300">{Number(value).toFixed(step < 1 ? 2 : 0)}{suffix}</span>
      </div>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} aria-label={label}
        onChange={(e) => onChange(parseFloat(e.target.value))} />
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className="flex items-center justify-between w-full py-1 text-xs text-slate-300">
      <span>{label}</span>
      <span className={cn("w-8 h-4 rounded-full relative transition-colors", checked ? "bg-violet-600" : "bg-slate-700")}>
        <span className={cn("absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all", checked ? "left-4" : "left-0.5")} />
      </span>
    </button>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center px-6">
      <div className="w-14 h-14 rounded-2xl bg-studio-elevated border border-studio-border flex items-center justify-center text-violet-400 mb-4">{icon}</div>
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      <p className="text-xs text-slate-500 max-w-sm mt-1.5 leading-relaxed">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <Loader2 className={cn("w-3.5 h-3.5 animate-spin", className)} />;
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "violet" | "amber" | "emerald" | "rose" | "blue" | "cyan" }) {
  const tones: Record<string, string> = {
    slate: "bg-slate-800/60 border-slate-700 text-slate-300",
    violet: "bg-violet-950/60 border-violet-800 text-violet-300",
    amber: "bg-amber-950/50 border-amber-800 text-amber-300",
    emerald: "bg-emerald-950/50 border-emerald-800 text-emerald-300",
    rose: "bg-rose-950/50 border-rose-800 text-rose-300",
    blue: "bg-blue-950/50 border-blue-800 text-blue-300",
    cyan: "bg-cyan-950/50 border-cyan-800 text-cyan-300",
  };
  return <span className={cn("chip", tones[tone])}>{children}</span>;
}

export function DemoBadge({ demo }: { demo: boolean }) {
  return demo ? <Badge tone="amber">DEMO OUTPUT</Badge> : <Badge tone="emerald">AI GENERATED</Badge>;
}

export function ViewHeader({ title, subtitle, actions, icon }: { title: string; subtitle?: string; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3 border-b border-studio-border bg-studio-bg/80 sticky top-0 z-10 backdrop-blur">
      <div className="flex items-start gap-3 min-w-0">
        {icon && <div className="mt-0.5 text-violet-400">{icon}</div>}
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-white tracking-tight">{title}</h1>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={cn("panel shadow-2xl max-h-[88vh] flex flex-col w-full", wide ? "max-w-5xl" : "max-w-xl")} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 h-11 border-b border-studio-border">
          <h2 className="text-sm font-semibold">{title}</h2>
          <button className="btn-ghost h-7 w-7 px-0" onClick={onClose} aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
        <div className="overflow-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export function Swatches({ colors, size = 14 }: { colors: string[]; size?: number }) {
  return (
    <div className="flex gap-0.5">
      {colors.map((c, i) => (
        <span key={i} title={c} style={{ background: c, width: size, height: size }} className="rounded-sm border border-black/40" />
      ))}
    </div>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  return (
    <button className="btn h-6 px-2 text-[10px]" onClick={() => navigator.clipboard.writeText(text)}>{label}</button>
  );
}
