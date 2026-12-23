"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

type FlowMap = {
  reviewedAt: string;
  scope: string;
  categories: { name: string; data: string }[];
  flows: { name: string; data: string; observed: string; confirm: string }[];
  lifecycle: string[];
  reviewItems: string[];
};

export function DataFlowMapPanel() {
  const [open, setOpen] = useState(false);
  const [map, setMap] = useState<FlowMap | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    if (open) { setOpen(false); return; }
    setOpen(true);
    if (map || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/maintenance/data-map", { cache: "no-store" });
      const result = await response.json() as FlowMap & { error?: string };
      if (!response.ok) throw Error(result.error || "Data map could not be loaded.");
      setMap(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data map could not be loaded.");
    } finally { setBusy(false); }
  }

  return <section className="rounded-xl border bg-white p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="font-bold">Data-flow map for counsel review</h3><p className="mt-1 max-w-3xl text-sm text-slate-600">Source-backed summary of information the app can handle, external services in code, and production facts that still need verification.</p></div>
      <Button variant="outline" onClick={() => void toggle()} aria-expanded={open}>{open ? "Hide data map" : "Open data map"}</Button>
    </div>
    {open && <div className="mt-4 space-y-5">
      {busy && <p role="status">Loading source review…</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {map && <>
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950"><strong>Repository review dated {map.reviewedAt}.</strong> {map.scope} This is not a legal opinion, compliance certification, privacy assessment, or security audit.</p>
        <div><h4 className="font-bold">Data categories represented in the app</h4><ul className="mt-2 grid gap-2 sm:grid-cols-2">{map.categories.map(item => <li key={item.name} className="rounded-lg border p-3 text-sm"><strong>{item.name}</strong><p className="mt-1 text-slate-700">{item.data}</p></li>)}</ul></div>
        <div><h4 className="font-bold">External and hosted flows</h4><div className="mt-2 space-y-2">{map.flows.map(flow => <details key={flow.name} className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold">{flow.name}</summary><dl className="mt-3 grid gap-2 text-sm"><div><dt className="font-semibold">Information</dt><dd>{flow.data}</dd></div><div><dt className="font-semibold">Observed in source</dt><dd>{flow.observed}</dd></div><div><dt className="font-semibold">Still to verify</dt><dd>{flow.confirm}</dd></div></dl></details>)}</div></div>
        <div><h4 className="font-bold">Lifecycle and retention findings</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{map.lifecycle.map(item => <li key={item}>{item}</li>)}</ul></div>
        <div className="rounded-lg bg-slate-50 p-3"><h4 className="font-bold">Human review before unrestricted launch</h4><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{map.reviewItems.map(item => <li key={item}>{item}</li>)}</ol><p className="mt-3 text-sm font-semibold">Keep the fictional-data beta boundary until the operator and counsel review the actual production setup.</p></div>
      </>}
    </div>}
  </section>;
}
