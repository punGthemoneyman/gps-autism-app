"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { MaintenanceCenter } from "./maintenance-center";
import { SectionJumpNav } from "@/components/section-jump-nav";
type Case = { id:string; subject:string; lane:string; status:string; updated_at:number };
type Event = { id:string; case_id:string; message:string; created_at:number };
export function SupportPanel({ operations = false, owner = false }: { operations?:boolean; owner?:boolean }) {
  const [cases,setCases]=useState<Case[]>([]), [events,setEvents]=useState<Event[]>([]);
  const [staff,setStaff]=useState(false), [error,setError]=useState(""), [busy,setBusy]=useState(false), [checked,setChecked]=useState("");
  const [subject,setSubject]=useState(""), [lane,setLane]=useState("Technical"), [note,setNote]=useState(""), [selected,setSelected]=useState(""), [status,setStatus]=useState("In progress");
  async function load() {
    try { const r=await fetch("/api/support"); const d=await r.json() as {error?:string;cases:Case[];events:Event[];staff:boolean;checkedAt:string}; if(!r.ok) throw Error(d.error); setCases(d.cases);setEvents(d.events);setStaff(d.staff);setChecked(d.checkedAt);setError(""); }
    catch(e) { setError(e instanceof Error?e.message:"Unable to load"); }
  }
  useEffect(()=>{void Promise.resolve().then(()=>load());},[]);
  async function save(method:string, payload:unknown) {
    setBusy(true);setError("");
    try {const r=await fetch("/api/support",{method,headers:{"content-type":"application/json"},body:JSON.stringify(payload)});const d=await r.json() as {error?:string;cases:Case[];events:Event[];staff:boolean;checkedAt:string};if(!r.ok)throw Error(d.error);if(method==="POST")setSubject("");else setNote("");await load();}
    catch(e){setError(e instanceof Error?e.message:"Unable to save");}finally{setBusy(false);}
  }
  return <div className="space-y-6">
    <h1 className="text-3xl font-bold">{operations?"Management & support":"Support requests"}</h1>
    <p>Private development beta. Use fictional information. Requests are saved here; phone, email delivery and staffed response hours are not connected yet.</p>
    <SectionJumpNav label={operations?"Operations sections":"Support sections"} items={[...(operations?[{id:"support-status",label:"Measured status"},...(owner?[{id:"support-maintenance",label:"Maintenance Center"}]:[])]:[]),{id:"support-create",label:"Create request"},{id:"support-cases",label:"Cases"}]} />
    {error&&<div role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error} <Button variant="outline" onClick={load}>Retry</Button></div>}
    {operations&&<section id="support-status" className="card scroll-mt-24 space-y-3"><h2 className="text-xl font-bold">Measured status</h2><p>Support database: {checked?"Last read succeeded":"Not confirmed"}</p>{checked&&<p>Checked {new Date(checked).toLocaleString()}</p>}<p>Open cases: {cases.filter(c=>c.status!=="Resolved").length}</p><p>Live AI is demo-only until its API connection is configured. The designer-only maintenance center includes on-demand health checks and issue reporting.</p><Button variant="outline" onClick={load}>Refresh status</Button></section>}
    {operations&&owner&&<div id="support-maintenance" className="scroll-mt-24"><MaintenanceCenter/></div>}
    <form id="support-create" className="card scroll-mt-24 space-y-4" onSubmit={e=>{e.preventDefault();void save("POST",{subject,lane});}}>
      <h2 className="text-xl font-bold">Create a request</h2>
      <label className="block">Support lane<select className="block border rounded p-3 w-full" value={lane} onChange={e=>setLane(e.target.value)}><option>Technical</option><option>Family navigation</option></select></label>
      <label className="block">What do you need help with?<textarea required minLength={3} maxLength={2000} className="block border rounded p-3 w-full" value={subject} onChange={e=>setSubject(e.target.value)}/></label>
      <Button disabled={busy}>{busy?"Saving…":"Save support request"}</Button>
    </form>
    <section id="support-cases" className="card scroll-mt-24 space-y-4"><h2 className="text-xl font-bold">{staff?"Staff case queue":"Your cases"}</h2>
      {cases.length===0&&<p>No saved cases.</p>}
      {cases.map(c=><article key={c.id} className="border rounded-xl p-4 space-y-2">
        <h3 className="font-bold">{c.subject}</h3><p>{c.lane} · {c.status}</p><p className="text-sm">Updated {new Date(c.updated_at).toLocaleString()}</p>
        <details><summary>Case history</summary>{events.filter(e=>e.case_id===c.id).map(e=><p key={e.id} className="mt-3">{new Date(e.created_at).toLocaleString()} — {e.message}</p>)}</details>
        {staff&&<Button variant="outline" onClick={()=>{setSelected(c.id);setStatus(c.status);}}>Manage case</Button>}
      </article>)}
    </section>
    {staff&&selected&&<form className="card space-y-4" onSubmit={e=>{e.preventDefault();void save("PATCH",{id:selected,status,message:note});}}>
      <h2 className="text-xl font-bold">Update case</h2><p>{cases.find(c=>c.id===selected)?.subject}</p>
      <label className="block">Status<select value={status} onChange={e=>setStatus(e.target.value)} className="block border rounded p-3 w-full">{["New","In progress","Waiting on family","Resolved"].map(s=><option key={s}>{s}</option>)}</select></label>
      <label className="block">Update visible to the family<textarea required maxLength={2000} value={note} onChange={e=>setNote(e.target.value)} className="block border rounded p-3 w-full"/></label>
      <Button disabled={busy}>Save case update</Button>
    </form>}
  </div>;
}
