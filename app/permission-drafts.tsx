"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type Person={email:string;name:string;role:string};
type Draft={id:string;discloser:string;recipient:string;recordCategory:string;purpose:string;signerName:string;status:string;created:number};
const field="mt-2 block w-full rounded-xl border border-slate-300 bg-white p-3";
export function PermissionDrafts({space,people}:{space:string;people:Person[]}){
 const [drafts,setDrafts]=useState<Draft[]>([]),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const [from,setFrom]=useState(""),[to,setTo]=useState(""),[category,setCategory]=useState("School records"),[purpose,setPurpose]=useState(""),[signer,setSigner]=useState(""),[understood,setUnderstood]=useState(false);
 async function refresh(){const r=await fetch("/api/permission-drafts?space="+encodeURIComponent(space));const d=await r.json() as {error?:string;drafts:Draft[]};if(!r.ok)throw Error(d.error);setDrafts(d.drafts);}
 useEffect(()=>{let active=true;fetch("/api/permission-drafts?space="+encodeURIComponent(space)).then(async r=>{const d=await r.json() as {error?:string;drafts:Draft[]};if(!r.ok)throw Error(d.error);return d.drafts}).then(rows=>{if(active){setDrafts(rows);setError("")}}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[space]);
 async function create(e:React.FormEvent){e.preventDefault();if(!understood)return;setBusy(true);setError("");setNotice("");
  try{const r=await fetch("/api/permission-drafts",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({space,discloser:from,recipient:to,recordCategory:category,purpose,signerName:signer})});const d=await r.json() as {error?:string};if(!r.ok)throw Error(d.error);setPurpose("");setUnderstood(false);await refresh();setNotice("Draft recorded for your review. It has not authorized record sharing.");}
  catch(e){setError(e instanceof Error?e.message:"Draft not saved.");}finally{setBusy(false)}
 }
 async function withdraw(id:string){setBusy(true);setError("");try{const r=await fetch("/api/permission-drafts",{method:"DELETE",headers:{"content-type":"application/json"},body:JSON.stringify({space,id})});const d=await r.json() as {error?:string};if(!r.ok)throw Error(d.error);await refresh();setNotice("Draft withdrawn.");}catch(e){setError(e instanceof Error?e.message:"Could not withdraw.");}finally{setBusy(false)}}
 return <section className="card space-y-4"><h2 className="text-xl font-bold">Family permission planning</h2>
  <p>As the Family workspace owner, you can record whom you want to share specified records with and why. This does not verify that you are the child’s legal decision maker. These are <strong>draft instructions for review</strong>. They do not unlock record sharing or replace a school or provider’s legally required consent process. Keep details fictional during beta.</p>
  <form className="grid gap-3 sm:grid-cols-2" onSubmit={create}>
   <label className="block">Who would disclose information?<select required className={field} value={from} onChange={e=>setFrom(e.target.value)}><option value="">Choose member</option>{people.map(p=><option key={p.email} value={p.email}>{p.name||p.email} · {p.role}</option>)}</select></label>
   <label className="block">Who would receive it?<select required className={field} value={to} onChange={e=>setTo(e.target.value)}><option value="">Choose member</option>{people.map(p=><option key={p.email} value={p.email}>{p.name||p.email} · {p.role}</option>)}</select></label>
   <label className="block">Type of records<select className={field} value={category} onChange={e=>setCategory(e.target.value)}><option>School records</option><option>Health information</option><option>Other records</option></select></label>
   <label className="block">Your name for this draft<input required maxLength={100} value={signer} onChange={e=>setSigner(e.target.value)} className={field} placeholder="Parent or guardian name" /></label>
   <label className="block sm:col-span-2">Why would these people share records?<textarea required minLength={10} maxLength={300} value={purpose} onChange={e=>setPurpose(e.target.value)} className={field} rows={2} placeholder="Example: Coordinate school support; use fictional information while testing." /></label>
   <label className="flex items-start gap-3 sm:col-span-2"><input type="checkbox" required checked={understood} onChange={e=>setUnderstood(e.target.checked)} />I understand this records a draft request only and does not grant legal permission to disclose school or health records.</label>
   <Button disabled={busy||!understood} className="sm:col-span-2">{busy?"Saving…":"Save permission draft"}</Button>
  </form>
  {notice&&<p role="status" className="text-green-800">{notice}</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}
  {drafts.length>0&&<div className="space-y-3"><h3 className="font-bold">Draft history</h3>{drafts.map(d=><article key={d.id} className="rounded-xl border p-4"><p className="font-bold">{d.recordCategory} · {d.status}</p><p className="mt-1 text-sm">{d.discloser} → {d.recipient}</p><p className="mt-1 text-sm">Purpose: {d.purpose}</p><p className="mt-1 text-sm">Recorded by {d.signerName} · {new Date(d.created).toLocaleString()}</p>{d.status==="Draft for review"&&<Button className="mt-2" variant="outline" disabled={busy} onClick={()=>void withdraw(d.id)}>Withdraw draft</Button>}</article>)}</div>}
 </section>;
}
