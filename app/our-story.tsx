"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SubscriptionPlans } from "./subscription-plans";
import { SectionJumpNav } from "@/components/section-jump-nav";

const plans=[
  {name:"Family Free",features:["Tasks and family profile — working","Federal resource directories and state-aware provider search — working in beta","Care team workspace — working in beta"]},
  {name:"GPS+ (planned)",features:["Live Ask GPS — server path prepared; API key and billing required","Manual document-linked deadlines and in-app alerts — working in beta; sample AI review awaits API connection; phone notifications pending","Provider source links and map search, funding sources, sample safety plan — working in beta; verified local listings and emergency alerting pending"]},
  {name:"Professional (planned)",features:["Shared goals and scoped care team records — working in beta","School and therapy records, assessments and dated follow-ups — working with sample data","Case assignment and owner review — working in beta; institutional workflows pending review"]},
];
export function OurStory({ founder }: { founder:boolean }) {
  const [story,setStory]=useState(""),[draft,setDraft]=useState(""),[editing,setEditing]=useState(false),[error,setError]=useState(""),[saving,setSaving]=useState(false);
  useEffect(()=>{fetch("/api/story").then(r=>r.json() as Promise<{text:string}>).then(d=>{setStory(d.text);setDraft(d.text)}).catch(()=>setError("The story could not be loaded."))},[]);
  async function save(){setSaving(true);setError("");try{
    const r=await fetch("/api/story",{method:"PUT",headers:{"content-type":"text/plain"},body:draft});
    const d=await r.json() as {error?:string};if(!r.ok)throw Error(d.error);setStory(draft.trim());setEditing(false);
  }catch(e){setError(e instanceof Error?e.message:"Could not save story.")}finally{setSaving(false)}}
  return <div className="space-y-6"><div><p className="eyebrow">Our story</p><h1 className="mt-2 text-3xl font-extrabold text-[#17446b]">Why GPS Autism exists</h1></div>
    <SectionJumpNav label="Our story sections" items={[{id:"story-origin",label:"Why it exists"},{id:"story-building",label:"What we're building"},...(founder?[{id:"story-founder",label:"Founder plan"}]:[])]} />
    <section id="story-origin" className="card scroll-mt-24 space-y-4"><p className="whitespace-pre-wrap text-lg leading-8">{story||"Loading our story…"}</p>
      {founder&&!editing&&<Button variant="outline" onClick={()=>setEditing(true)}>Edit our story</Button>}
      {founder&&editing&&<div className="space-y-3"><label className="font-bold" htmlFor="story-draft">Your family’s words</label><textarea id="story-draft" rows={8} maxLength={3000} className="block w-full rounded-xl border p-3" value={draft} onChange={e=>setDraft(e.target.value)}/><Button disabled={saving} onClick={save}>Save story</Button><Button variant="ghost" onClick={()=>{setDraft(story);setEditing(false)}}>Cancel</Button></div>}
      {error&&<p role="alert" className="text-red-700">{error}</p>}
    </section>
    <section id="story-building" className="card scroll-mt-24"><h2 className="text-xl font-bold text-[#17446b]">What we’re building</h2><p className="mt-2">A clearer path to family support, education, therapy and benefits, with people who care working together on the next steps.</p></section>
    {founder&&<section id="story-founder" className="scroll-mt-24 space-y-4"><h2 className="text-2xl font-bold text-[#17446b]">Founder Plan · pricing</h2><p>Subscriber pricing proposals and organization plans are collected here. Billing remains off in this beta; the prices below do not charge anyone.</p>
      <SubscriptionPlans/>
      <div className="grid gap-4 md:grid-cols-2">{plans.map(p=><article className="card" key={p.name}><h3 className="text-lg font-bold">{p.name}</h3><ul className="mt-3 list-disc space-y-2 pl-5">{p.features.map(f=><li key={f}>{f}</li>)}</ul></article>)}</div>
      <article className="card"><h3 className="text-lg font-bold">Organization pricing plan</h3><p className="mt-2">Institution pricing has not been set. Keep this plan marked as planned until staff-count tiers, contracted services, and billing terms are decided.</p></article></section>}
  </div>;
}
