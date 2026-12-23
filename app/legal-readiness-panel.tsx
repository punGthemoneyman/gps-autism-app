"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";

type Control = { key: string; label: string; description: string };
type State = { code: string; name: string };
type Review = { jurisdiction: string; controlKey: string; status: "applicable" | "not-applicable" | "blocked"; evidenceUrl: string; note: string; reviewedAt: number };
type Data = { controls: Control[]; states: State[]; reviews: Review[] };

export function LegalReadinessPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [jurisdiction, setJurisdiction] = useState("US");
  const [controlKey, setControlKey] = useState("");
  const [status, setStatus] = useState<Review["status"]>("applicable");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/maintenance/legal-readiness", { cache: "no-store" });
    const result = await response.json() as Data & { error?: string };
    if (!response.ok) throw Error(result.error || "Legal readiness status unavailable.");
    setData(result);
    setControlKey(current => current || result.controls[0]?.key || "");
  }, []);
  useEffect(() => { const initial = window.setTimeout(() => void load().catch(cause => setError(cause instanceof Error ? cause.message : "Legal readiness status unavailable.")), 0); return () => window.clearTimeout(initial); }, [load]);

  const selectedControl = data?.controls.find(control => control.key === controlKey);
  const currentReview = useMemo(() => data?.reviews.find(review => review.jurisdiction === jurisdiction && review.controlKey === controlKey) || null, [data, jurisdiction, controlKey]);
  const stateCount = data?.states.length || 0;
  const releaseGate = useMemo(() => {
    if (!data) return null;
    const stateSpecific = new Set(["state-privacy", "state-breach", "children"]);
    const latest = new Map(data.reviews.map(review => [`${review.jurisdiction}:${review.controlKey}`, review]));
    const expected = [
      ...data.controls.map(control => ({ jurisdiction: "US", controlKey: control.key })),
      ...data.states.flatMap(state => data.controls.filter(control => stateSpecific.has(control.key)).map(control => ({ jurisdiction: state.code, controlKey: control.key }))),
    ];
    const missing = expected.filter(item => !latest.has(`${item.jurisdiction}:${item.controlKey}`));
    const blocked = expected.filter(item => latest.get(`${item.jurisdiction}:${item.controlKey}`)?.status === "blocked");
    return { total: expected.length, missing: missing.length, blocked: blocked.length, ready: missing.length === 0 && blocked.length === 0 };
  }, [data]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/maintenance/legal-readiness", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ jurisdiction, controlKey, status, evidenceUrl, note }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw Error(result.error || "Legal review entry could not be saved.");
      setMessage("Review evidence saved to the audit history."); setEvidenceUrl(""); setNote(""); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Legal review entry could not be saved."); }
    finally { setBusy(false); }
  }

  return <section className="space-y-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50/60 p-4" aria-labelledby="legal-readiness-title">
    <div><p className="eyebrow">Designer-only · internal register</p><h3 id="legal-readiness-title" className="text-xl font-extrabold">Legal and privacy readiness</h3><p className="mt-1 text-sm text-slate-700">Track the legal review, source and evidence. Every state starts as “Needs legal review”; an app status is never a certification of compliance. Ask qualified counsel to determine which laws apply before changing a status.</p></div>
    <div className="grid gap-3 sm:grid-cols-2"><ReadinessCount label="National control areas" value={`${data?.controls.length || "…"} tracked`}/><ReadinessCount label="State and D.C. jurisdictions" value={`${stateCount || "…"} tracked`}/></div>
    {releaseGate && <div className={`rounded-xl border p-4 ${releaseGate.ready ? "border-emerald-300 bg-emerald-50" : "border-red-300 bg-red-50"}`} role="status" aria-live="polite"><p className="font-extrabold">{releaseGate.ready ? "Review register complete · separate release checks still required" : "National launch gate: blocked"}</p><p className="mt-1 text-sm">{releaseGate.ready ? "All tracked national and state-specific entries have evidence. This only confirms register coverage; it does not certify legal compliance or replace counsel review." : `${releaseGate.missing} of ${releaseGate.total} required review entries are missing${releaseGate.blocked ? `; ${releaseGate.blocked} are marked blocked` : ""}. Complete the national controls and state privacy, breach-notice, and child-privacy reviews before a national release.`}</p><p className="mt-1 text-xs">The site can still be published as a fictional-data test beta. A completed register is not a legal clearance.</p></div>}
    <div className="grid gap-3 rounded-xl border bg-white p-3 sm:grid-cols-2">
      <label className="text-sm font-semibold">Jurisdiction<select className="mt-1 block w-full rounded-lg border p-2" value={jurisdiction} onChange={event=>setJurisdiction(event.target.value)}><option value="US">United States · national</option>{data?.states.map(state=><option key={state.code} value={state.code}>{state.name}</option>)}</select></label>
      <label className="text-sm font-semibold">Review area<select className="mt-1 block w-full rounded-lg border p-2" value={controlKey} onChange={event=>setControlKey(event.target.value)}>{data?.controls.map(control=><option key={control.key} value={control.key}>{control.label}</option>)}</select></label>
    </div>
    {selectedControl&&<div className="rounded-xl border bg-white p-3"><p className="font-bold">{selectedControl.label}</p><p className="mt-1 text-sm text-slate-600">{selectedControl.description}</p><p className="mt-2 text-sm"><strong>Current status: </strong>{currentReview?statusLabel(currentReview.status):"Needs legal review"}</p>{currentReview&&<><a className="mt-1 inline-block text-sm text-blue-800 underline" href={currentReview.evidenceUrl} target="_blank" rel="noreferrer">Latest review source</a><p className="mt-1 text-sm text-slate-700">{currentReview.note}</p><p className="mt-1 text-xs text-slate-500">Last recorded {new Date(currentReview.reviewedAt).toLocaleString()}</p></>}</div>}
    <form className="space-y-3 rounded-xl border bg-white p-3" onSubmit={event=>void save(event)}>
      <h4 className="font-bold">Record a counsel-reviewed result</h4>
      <label className="block text-sm font-semibold">Assessment<select className="mt-1 block w-full rounded-lg border p-2" value={status} onChange={event=>setStatus(event.target.value as Review["status"])}><option value="applicable">Applicable — counsel confirmed</option><option value="not-applicable">Not applicable — counsel confirmed</option><option value="blocked">Blocked — unresolved / action required</option></select></label>
      <label className="block text-sm font-semibold">Official statute, regulator guidance, or reviewed evidence URL<input className="mt-1 block w-full rounded-lg border p-2 font-normal" type="url" required maxLength={1000} value={evidenceUrl} onChange={event=>setEvidenceUrl(event.target.value)} placeholder="https://…" /></label>
      <label className="block text-sm font-semibold">Review note<textarea className="mt-1 block w-full rounded-lg border p-2 font-normal" required minLength={10} maxLength={1000} rows={3} value={note} onChange={event=>setNote(event.target.value)} placeholder="Summarize counsel’s determination and any follow-up." /></label>
      <p className="text-xs text-slate-600">Keep this register free of names, account details, medical information, diagnoses, ZIP codes and user reports. Entries are append-only and visible to the designer.</p>
      <Button type="submit" disabled={busy||!data}>{busy?"Saving…":"Save review evidence"}</Button>
    </form>
    {message&&<p role="status" className="text-sm text-emerald-800">{message}</p>}{error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
    <div className="rounded-xl bg-white p-3 text-sm text-slate-700"><h4 className="font-bold">Research basis</h4><p className="mt-1">Federal requirements and official regulator guidance are summarized in the repository’s <code>LEGAL_AND_MAINTENANCE.md</code>. State laws change and depend on facts; the per-state register is intentionally unreviewed until counsel verifies each state’s statutes, effective dates, coverage thresholds and exceptions.</p></div>
  </section>;
}

function statusLabel(status: Review["status"]) { return status === "applicable" ? "Counsel reviewed · applicable" : status === "not-applicable" ? "Counsel reviewed · not applicable" : "Blocked · follow-up required"; }
function ReadinessCount({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border bg-white p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 font-bold text-indigo-900">{value}</p></div>; }
