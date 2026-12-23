"use client";
import { useEffect, useState } from "react";

type Status = { checkedAt:string; features:Record<string,boolean> };
const labels:Record<string,string> = {
  cmsProviderSearch:"CMS NPI provider search",
  askGps:"Ask GPS live AI",
  documentReview:"AI draft review for sample files",
  translation:"Interface translation service",
  emailSignIn:"Email sign-in codes",
  videoMeetings:"Video meetings",
};

export function PilotStatus() {
  const [status,setStatus]=useState<Status|null>(null);
  const [error,setError]=useState(false);
  useEffect(()=>{let active=true;fetch("/api/pilot/status",{cache:"no-store"}).then(async response=>{if(!response.ok)throw Error();return response.json() as Promise<Status>}).then(value=>{if(active)setStatus(value)}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[]);
  return <section className="rounded-2xl border bg-white p-5" aria-labelledby="feature-status-title">
    <h2 id="feature-status-title" className="text-xl font-bold text-[#17446b]">Feature connection status</h2>
    <p className="mt-1 text-sm text-slate-700">This reports whether a service connection is configured. It does not confirm service quality, legal readiness, or availability.</p>
    {error&&<p role="status" className="mt-4">Connection status could not be checked. Try again later.</p>}
    {!status&&!error&&<p role="status" className="mt-4">Checking connections…</p>}
    {status&&<><ul className="mt-4 grid gap-2 sm:grid-cols-2">{Object.entries(status.features).map(([key,ready])=><li key={key} className="flex items-center justify-between gap-3 rounded-lg border p-3"><span>{labels[key]||key}</span><strong className={ready?"text-emerald-800":"text-slate-600"}>{ready?"Connected":"Not connected"}</strong></li>)}</ul><p className="mt-3 text-xs text-slate-600">Checked {new Date(status.checkedAt).toLocaleString()}.</p></>}
  </section>;
}
