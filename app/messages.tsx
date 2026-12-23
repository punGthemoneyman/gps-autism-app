"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SectionJumpNav } from "@/components/section-jump-nav";
import { TeamMessages, type TeamPerson } from "./professional";

type Space={id:string;name:string;type:string;role:string;scope:string};
type Thread={email:string;count:number;latest:number};

export function MessagesBoard(){
 const [spaces,setSpaces]=useState<Space[]>([]),[space,setSpace]=useState(""),[people,setPeople]=useState<TeamPerson[]>([]),[threads,setThreads]=useState<Thread[]>([]),[selected,setSelected]=useState<TeamPerson|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 async function loadSpaces(){const r=await fetch("/api/team",{cache:"no-store"});const d=await r.json() as {error?:string;spaces:Space[]};if(!r.ok)throw Error(d.error||"Could not load your care teams.");setSpaces(d.spaces);setSpace(current=>d.spaces.some(s=>s.id===current)?current:d.spaces[0]?.id||"");}
 useEffect(()=>{let alive=true;void Promise.resolve().then(()=>loadSpaces()).catch(e=>{if(alive)setError(e.message)}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[]);
 useEffect(()=>{if(!space)return;let alive=true;Promise.all([
   fetch("/api/collaboration?space="+encodeURIComponent(space),{cache:"no-store"}).then(async r=>{const d=await r.json() as {error?:string;people:TeamPerson[];selfEmail:string};if(!r.ok)throw Error(d.error||"Could not load team members.");return d}),
   fetch("/api/messages?space="+encodeURIComponent(space),{cache:"no-store"}).then(async r=>{const d=await r.json() as {error?:string;threads:Thread[]};if(!r.ok)throw Error(d.error||"Could not load messages.");return d.threads})
  ]).then(([detail,conversations])=>{if(!alive)return;setPeople(detail.people.filter(p=>p.email!==detail.selfEmail));setThreads(conversations);setSelected(current=>current&&detail.people.some(p=>p.email===current.email)?current:null)}).catch(e=>{if(alive)setError(e.message)}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[space]);
 const personFor=(email:string)=>people.find(p=>p.email===email)||{email,name:email,role:"Team member",scope:"",connection:"",bio:"",avatarVersion:0};
 return <div className="space-y-5">
  <header><p className="eyebrow">Care team</p><h1 className="mt-1 text-3xl font-extrabold text-[#17446b]">Messages</h1><p className="mt-2 max-w-3xl text-slate-600">Send a private in-app coordination message to an active member of a shared workspace. Messages remain as written and are not automatically translated.</p></header>
  {spaces.length>0&&<SectionJumpNav label="Message sections" items={[{id:"message-workspace",label:"Workspace"},{id:"message-people",label:"People"},{id:"message-conversation",label:"Conversation"},...(threads.length?[{id:"message-recent",label:"Recent conversations"}]:[])]} moreLabel="More" />}
  {error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}<Button variant="outline" className="ml-3" onClick={()=>{setError("");void loadSpaces().catch(e=>setError(e.message))}}>Retry</Button></p>}
  {!loading&&!spaces.length&&<section className="card"><h2 className="text-lg font-bold">No shared team workspaces yet</h2><p className="mt-2 text-slate-600">Messages become available after you create or accept a family or care-team invitation.</p></section>}
  {spaces.length>0&&<section id="message-workspace" className="card scroll-mt-24 space-y-4"><label className="block max-w-xl font-bold">Workspace<select className="mt-2 block w-full rounded-xl border border-slate-300 bg-white p-3" value={space} onChange={e=>{setLoading(true);setError("");setPeople([]);setThreads([]);setSpace(e.target.value);setSelected(null)}}>{spaces.map(s=><option key={s.id} value={s.id}>{s.name} · {s.type} · {s.role}</option>)}</select></label>
   <div className="grid gap-5 lg:grid-cols-[minmax(230px,0.7fr)_minmax(0,1.3fr)]"><section id="message-people" className="scroll-mt-24 space-y-3"><h2 className="text-lg font-bold">People you can contact</h2>{loading?<p role="status">Loading workspace members…</p>:!people.length?<p className="text-sm text-slate-600">No other active members are visible for this workspace.</p>:people.map(p=><button type="button" key={p.email} onClick={()=>setSelected(p)} aria-pressed={selected?.email===p.email} className={`w-full rounded-xl border p-3 text-left ${selected?.email===p.email?"border-[#147d82] bg-[#eff8f7]":"bg-white hover:border-slate-400"}`}><span className="block font-bold text-[#17446b]">{p.name||p.email}</span><span className="mt-1 block text-sm text-slate-600">{p.connection||p.role}</span>{threads.find(t=>t.email===p.email)&&<span className="mt-1 block text-xs text-slate-500">{threads.find(t=>t.email===p.email)?.count} message(s) · {new Date(threads.find(t=>t.email===p.email)!.latest).toLocaleDateString()}</span>}</button>)}</section>
    <section id="message-conversation" className="min-w-0 scroll-mt-24">{selected?<TeamMessages key={space+selected.email} space={space} person={selected} onClose={()=>setSelected(null)}/>:<div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed p-6 text-center text-slate-600">Choose a care-team member to open the conversation or write the first message.</div>}
     {!!threads.length&&<details id="message-recent" className="mt-4 scroll-mt-24 rounded-xl border bg-white p-4"><summary className="cursor-pointer font-bold">Recent conversations ({threads.length})</summary><div className="mt-3 space-y-2">{threads.map(t=><button type="button" key={t.email} onClick={()=>setSelected(personFor(t.email))} className="block w-full rounded-lg border p-3 text-left hover:bg-slate-50"><span className="font-bold">{personFor(t.email).name||t.email}</span><span className="block text-sm text-slate-600">{t.count} message(s) · {new Date(t.latest).toLocaleString()}</span></button>)}</div></details>}
    </section></div>
  </section>}
 </div>;
}
