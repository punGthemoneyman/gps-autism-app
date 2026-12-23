"use client";
import { useEffect, useState } from "react";

type FileRow = { id:string; filename:string; mime:string; size:number };
export type FamilyMatch = { fileId:string; filename:string; evidence:string; confirmedAt:string };

export function SampleMatchPanel({programId,documentName,match,onConfirm,onRemove,onVault,signedIn}:{programId:string;documentName:string;match?:FamilyMatch;onConfirm:(m:FamilyMatch)=>void;onRemove:()=>void;onVault:()=>void;signedIn:boolean}) {
  const [files,setFiles]=useState<FileRow[]>([]),[selected,setSelected]=useState(""),[evidence,setEvidence]=useState(""),[checked,setChecked]=useState(false),[error,setError]=useState(""),[loading,setLoading]=useState(true);
  useEffect(()=>{if(!signedIn)return;let active=true;fetch("/api/sample-uploads",{cache:"no-store"}).then(async r=>{const d=await r.json() as {error?:string;files:FileRow[]};if(!r.ok)throw Error(d.error||"Could not load files.");return d.files as FileRow[]}).then(rows=>{if(active){setFiles(rows);setError("")}}).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[signedIn,programId,documentName,match?.fileId]);
  if(!signedIn)return <p className="mt-2 text-sm text-slate-600">Sign in to link a fictional sample file to this requirement.</p>;
  const exists=!!match&&files.some(f=>f.id===match.fileId);
  return <div className="mt-3 border-t pt-3 text-sm">
    {match&&<div className={exists?"rounded-lg bg-blue-50 p-3":"rounded-lg bg-amber-50 p-3"}><p className="font-bold">{loading?"Checking linked file…":exists?"Family-confirmed sample match":"Linked file missing — review again"}</p><p className="break-all">{match.filename}</p><p className="mt-1">Evidence you recorded: {match.evidence}</p><p className="mt-1 text-slate-600">{loading?"Confirming that the file is still in your Vault.":exists?"You confirmed this sample belongs to this checklist item. The agency has not verified or accepted it.":"This file is no longer listed in your Vault. Do not rely on this match."}</p><button type="button" className="mt-2 font-bold text-[#17446b] underline" onClick={onRemove}>Remove match</button></div>}
    <details className="mt-3"><summary className="cursor-pointer font-bold text-[#17446b]">{match?"Replace sample match":"Match a sample file"}</summary><p className="mt-2 text-slate-600">Open the file in Vault, check its contents and select it here. Filenames alone are not proof. Use fictional or fully redacted files in this beta.</p><button type="button" onClick={onVault} className="mt-2 font-bold text-[#17446b] underline">Open Vault to inspect a file</button>
      {loading&&<p role="status">Loading files…</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}
      <label className="mt-3 block font-bold">Sample file<select className="mt-1 block w-full rounded-lg border p-2" value={selected} onChange={e=>{setSelected(e.target.value);setChecked(false)}}><option value="">Choose an uploaded file</option>{files.map(f=><option key={f.id} value={f.id}>{f.filename}</option>)}</select></label>
      <label className="mt-3 block font-bold">What in this file supports this match?<input maxLength={200} className="mt-1 block w-full rounded-lg border p-2" placeholder="For example: the report title and date" value={evidence} onChange={e=>setEvidence(e.target.value)}/></label>
      <label className="mt-3 flex gap-2"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/><span>I opened this sample and checked that it supports “{documentName}” for my family.</span></label>
      <button type="button" disabled={!selected||evidence.trim().length<5||!checked} className="mt-3 rounded-lg bg-[#17446b] px-4 py-2 font-bold text-white disabled:opacity-50" onClick={()=>{const file=files.find(f=>f.id===selected);if(!file)return;onConfirm({fileId:file.id,filename:file.filename,evidence:evidence.trim(),confirmedAt:new Date().toISOString()});setSelected("");setEvidence("");setChecked(false)}}>Confirm sample match</button>
    </details>
  </div>;
}
