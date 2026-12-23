"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

type Event={action:string;subject_id:string|null;created_at:number};
export function PersonalActivity(){
  const [events,setEvents]=useState<Event[]|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  async function load(){setBusy(true);setError("");try{const r=await fetch("/api/personal-audit",{cache:"no-store"});const d=await r.json() as {events?:Event[];error?:string};if(!r.ok)throw Error(d.error||"Activity unavailable.");setEvents(d.events||[])}catch(e){setError(e instanceof Error?e.message:"Activity unavailable.")}finally{setBusy(false)}}
  return <section className="border-t pt-4"><h3 className="font-bold">Personal activity</h3><p className="mt-1 text-sm text-slate-600">Recent saves and sample file access. This history does not contain the file contents.</p><Button className="mt-3" variant="outline" disabled={busy} onClick={()=>void load()}>{busy?"Loading…":"Show activity"}</Button>{error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}{events&&<ol className="mt-3 max-h-56 overflow-y-auto text-sm">{events.map((e,i)=><li key={i} className="border-b py-2">{new Date(e.created_at).toLocaleString()} · {e.action}</li>)}{events.length===0&&<li>No activity recorded yet.</li>}</ol>}</section>
}
