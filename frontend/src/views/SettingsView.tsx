"use client";
import { useEffect, useState } from "react";
import { KeyRound, Save, Settings, User } from "lucide-react";
import { api } from "@/lib/api";
import { useStudio } from "@/lib/store";
import { Badge, Field, Toggle, ViewHeader } from "@/components/ui";

export function SettingsView() {
  const s = useStudio();
  const [providers, setProviders] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<Record<string, any>>({});
  const [me, setMe] = useState<any>(null);
  const [auth, setAuth] = useState({ email: "", name: "", password: "", mode: "login" as "login" | "register" });

  const load = async () => {
    const [pr, user] = await Promise.all([api.get<any[]>("/api/providers"), api.get<any>("/api/auth/me")]);
    setProviders(pr);
    setMe(user);
  };
  useEffect(() => { load(); }, []);

  const saveProvider = async (id: string) => {
    const d = drafts[id] || {};
    const cur = providers.find((x) => x.id === id);
    await s.run(`Saving ${id} configuration`, () => api.put(`/api/providers/${id}`, {
      enabled: d.enabled ?? cur.enabled,
      api_key: d.api_key || undefined,
      default_model: d.default_model ?? cur.default_model_override,
      base_url: d.base_url ?? cur.base_url,
      budget_limit_usd: parseFloat(d.budget_limit_usd ?? cur.budget_limit_usd) || 10,
    }), `${id} saved securely server-side`);
    setDrafts((x) => ({ ...x, [id]: {} }));
    load();
  };

  const submitAuth = async () => {
    const endpoint = auth.mode === "register" ? "/api/auth/register" : "/api/auth/login";
    const r = await s.run("Authenticating", () => api.post<{ token: string; user: any }>(endpoint, auth), "Signed in");
    if (r) { localStorage.setItem("cineforge_token", r.token); load(); s.refreshProjects(); }
  };

  return (
    <div>
      <ViewHeader title="Provider & Studio Settings" subtitle="API keys are stored server-side only and never exposed back to the browser. Demo Mode works free offline." icon={<Settings className="w-5 h-5" />} />
      <div className="p-5 space-y-6 max-w-5xl">
        <section className="panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2"><User className="w-4 h-4 text-violet-400" />Account & Local-Only Mode</h2>
            {me && <Badge tone={me.local_mode ? "emerald" : "violet"}>{me.local_mode ? "Local-Only Mode" : me.email}</Badge>}
          </div>
          {me && !me.local_mode ? (
            <button className="btn h-7" onClick={() => { localStorage.removeItem("cineforge_token"); load(); s.toast("Switched back to Local-Only Mode"); }}>Sign out to Local Mode</button>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
              {auth.mode === "register" && <Field label="Name"><input className="input" value={auth.name} onChange={(e) => setAuth({ ...auth, name: e.target.value })} /></Field>}
              <Field label="Email"><input className="input" value={auth.email} onChange={(e) => setAuth({ ...auth, email: e.target.value })} placeholder="director@studio.com" /></Field>
              <Field label="Password"><input type="password" className="input" value={auth.password} onChange={(e) => setAuth({ ...auth, password: e.target.value })} /></Field>
              <div className="flex gap-1.5">
                <button className="btn-primary flex-1" onClick={submitAuth}>{auth.mode === "login" ? "Sign in" : "Register"}</button>
                <button className="btn" onClick={() => setAuth({ ...auth, mode: auth.mode === "login" ? "register" : "login" })}>{auth.mode === "login" ? "New?" : "Login"}</button>
              </div>
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="section-title flex items-center gap-2"><KeyRound className="w-3.5 h-3.5" />AI Providers & Capability Registry</div>
          {providers.map((pv) => {
            const d = drafts[pv.id] || {};
            return (
              <div key={pv.id} className="panel p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">{pv.name}</div>
                    <div className="text-[11px] text-slate-500">{pv.notes}</div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {pv.is_demo && <Badge tone="amber">DEMO MODE</Badge>}
                    {pv.supports_llm && <Badge tone="violet">LLM</Badge>}
                    {pv.supports_image && <Badge tone="blue">Image</Badge>}
                    {pv.supports_video && <Badge tone="cyan">Video</Badge>}
                    {pv.api_key_masked && <Badge tone="emerald">Key: {pv.api_key_masked}</Badge>}
                  </div>
                </div>
                {!pv.is_demo && (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end pt-2 border-t border-studio-border">
                    <Field label="API Key (stored server-side)">
                      <input type="password" className="input" placeholder={pv.api_key_masked || "Paste key…"} value={d.api_key ?? ""} onChange={(e) => setDrafts({ ...drafts, [pv.id]: { ...d, api_key: e.target.value } })} />
                    </Field>
                    <Field label="Model override">
                      <input className="input" placeholder={pv.default_model} value={d.default_model ?? pv.default_model_override ?? ""} onChange={(e) => setDrafts({ ...drafts, [pv.id]: { ...d, default_model: e.target.value } })} />
                    </Field>
                    <Field label="Budget limit ($)">
                      <input type="number" step={1} className="input" value={d.budget_limit_usd ?? pv.budget_limit_usd} onChange={(e) => setDrafts({ ...drafts, [pv.id]: { ...d, budget_limit_usd: e.target.value } })} />
                    </Field>
                    <div className="flex items-center gap-2">
                      <div className="flex-1"><Toggle label="Enabled" checked={d.enabled ?? pv.enabled} onChange={(v) => setDrafts({ ...drafts, [pv.id]: { ...d, enabled: v } })} /></div>
                      <button className="btn-primary h-8" onClick={() => saveProvider(pv.id)}><Save className="w-3.5 h-3.5" />Save</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
