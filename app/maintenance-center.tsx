"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LegalReadinessPanel } from "./legal-readiness-panel";
import { DataFlowMapPanel } from "./data-flow-map-panel";

type Event = { id: string; code: string; severity: string; status: string; summary: string; createdAt: number; resolvedAt: number | null };
type Check = { name: string; ok: boolean; detail: string };
type Center = { events: Event[]; status: string; stateCoverage: number; liveAi: string; emailAlerts:string; checkedAt: string; error?: string };

export function MaintenanceCenter() {
  const [center, setCenter] = useState<Center | null>(null);
  const [checks, setChecks] = useState<Check[]>([]);
  const [checkedAt, setCheckedAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/maintenance/center", { cache: "no-store" });
      const data = await response.json() as Center;
      if (!response.ok) throw Error(data.error || "Maintenance status unavailable.");
      setCenter(data); setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Maintenance status unavailable."); }
  }, []);

  useEffect(() => { const initial = window.setTimeout(() => void load(), 0); const interval = window.setInterval(() => void load(), 60_000); return () => { window.clearTimeout(initial); window.clearInterval(interval); }; }, [load]);

  async function runChecks() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/maintenance/center", { method: "PUT", headers: { "content-type": "application/json" }, body: "{}" });
      const data = await response.json() as { checks?: Check[]; checkedAt?: string; error?: string };
      if (!response.ok) throw Error(data.error || "Checks did not finish.");
      setChecks(data.checks || []); setCheckedAt(data.checkedAt || ""); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Checks did not finish."); }
    finally { setBusy(false); }
  }

  async function acknowledge(id: string) {
    try {
      const response = await fetch("/api/maintenance/center", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "acknowledge", id }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw Error(data.error || "Could not acknowledge the alert.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not acknowledge the alert."); }
  }

  const openEvents = center?.events.filter(event => event.status === "open") || [];
  return <section className="card space-y-5 border-2 border-[#17446b]" aria-labelledby="maintenance-center-title">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">Designer access</p><h2 id="maintenance-center-title" className="mt-1 text-2xl font-extrabold">National maintenance center</h2><p className="mt-2 max-w-3xl text-sm text-slate-600">App health, Ask GPS, resource-directory checks, and reported errors. Automated repair is limited to reversible code or service recovery. Policy, eligibility, security, and data changes require review.</p></div><Button disabled={busy} onClick={()=>void runChecks()}>{busy?"Checking…":"Run checks now"}</Button></div>
    {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Status label="App and database" value={center?.status||"Checking"}/><Status label="State and D.C. coverage" value={center?`${center.stateCoverage}/51`:"Checking"}/><Status label="Ask GPS" value={center?.liveAi==="configured"?"Live AI configured":"Demo only · connection not set"}/><Status label="Immediate email alerts" value={center?.emailAlerts==="configured"?"Configured":"Not configured"}/></div>
    {checkedAt&&<p className="text-xs text-slate-500">Last manual check: {new Date(checkedAt).toLocaleString()}</p>}
    {checks.length>0&&<div className="space-y-2 rounded-xl bg-slate-50 p-4"><h3 className="font-bold">Latest check results</h3>{checks.map(check=><p key={check.name} className="text-sm"><strong className={check.ok?"text-emerald-800":"text-red-800"}>{check.ok?"Passed":"Needs attention"} · {check.name}</strong><span className="block text-slate-600">{check.detail}</span></p>)}</div>}
    <div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-bold">Open alerts <span className="rounded-full bg-red-100 px-2 py-1 text-sm text-red-800">{openEvents.length}</span></h3><Button variant="outline" onClick={()=>void load()}>Refresh</Button></div>
      {openEvents.length===0?<p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">No open app-reported errors. Run checks now to verify database, live provider search, and state coverage.</p>:openEvents.map(event=><article key={event.id} className="rounded-xl border border-amber-300 bg-amber-50 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-amber-900">{event.severity} · {event.code}</p><p className="mt-1 font-semibold">{event.summary}</p><p className="mt-1 text-xs text-slate-600">Reported {new Date(event.createdAt).toLocaleString()}</p></div><Button variant="outline" onClick={()=>void acknowledge(event.id)}>Mark reviewed</Button></div></article>)}
    </div>
    <div className="rounded-xl border bg-white p-4 text-sm text-slate-700"><h3 className="font-bold">Alert and privacy behavior</h3><p className="mt-1">Ask GPS failures switch the current response to demo mode and create a deduplicated alert. Error reports omit prompts, names, ZIP codes, diagnoses, and message text. Alerts appear here and the scheduled checker reports unresolved failures to the designer.</p><p className="mt-2">Acknowledge means reviewed; it does not mean a defect has been fixed. If a check fails, verify recovery in this center after the repair.</p></div>
    <LegalReadinessPanel />
    <DataFlowMapPanel />
  </section>;
}

function Status({label,value}:{label:string;value:string}) { return <div className="rounded-xl border bg-white p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 font-bold text-[#17446b]">{value}</p></div>; }
