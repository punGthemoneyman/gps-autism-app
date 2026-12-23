"use client";
import { useEffect, useState } from "react";
import { getUsStateName, type UsStateCode } from "@/lib/us-states";
type Agency={id:string;name:string;address:string;zip:string;phone:string|null};
type Results={local:Agency[];statewide:Agency[];partial:boolean;source:string;sourceUrl:string;retrievedAt:string};
export function HousingAgencyResults({state,zip}:{state:UsStateCode;zip:string}){
 const [result,setResult]=useState<{key:string;data:Results|null;status:"ready"|"error"}|null>(null);
 const key=`${state}:${zip}`;
 const valid=/^\d{5}$/.test(zip);
 const current=result?.key===key?result:null;
 const status=!valid?"idle":current?.status||"loading";
 const data=current?.data||null;
 useEffect(()=>{
  if(!/^\d{5}$/.test(zip))return;
  const controller=new AbortController();
  fetch(`/api/housing-agencies?state=${state}&zip=${zip}`,{signal:controller.signal}).then(async res=>{if(!res.ok)throw Error();return await res.json() as Results}).then(data=>{if(!controller.signal.aborted)setResult({key:`${state}:${zip}`,data,status:"ready"})}).catch(()=>{if(!controller.signal.aborted)setResult({key:`${state}:${zip}`,data:null,status:"error"})});
  return ()=>controller.abort();
 },[state,zip]);
 if(status==="idle")return <p className="mt-4 text-sm">Enter a five-digit ZIP above to find public housing agencies in the app.</p>;
 return <section className="mt-5 rounded-xl border border-teal-200 bg-white p-4" aria-labelledby="housing-agency-heading"><h3 id="housing-agency-heading" className="text-lg font-bold">Public housing agencies</h3><p className="mt-1 text-sm">HUD-listed offices: ask about the areas they serve, accessibility, eligibility, waitlists and whether applications are open. An office outside your ZIP may still serve you.</p>
 {status==="loading"&&<p role="status" className="mt-3">Searching HUD listings…</p>}
 {status==="error"&&<p role="alert" className="mt-3">HUD results are unavailable right now. <a href="https://www.hud.gov/program_offices/public_indian_housing/pha/contacts" target="_blank" rel="noopener noreferrer" className="font-bold underline">Open HUD’s directory</a> to continue.</p>}
 {data&&<><p className="mt-3 text-xs">Source: <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{data.source}</a> · retrieved {new Date(data.retrievedAt).toLocaleString()}. {data.partial?"This is a limited sample. ":""}Office location does not establish service area or availability.</p>{([{title:`Offices in ZIP ${zip}`,items:data.local},{title:`Other offices in ${getUsStateName(state)}`,items:data.statewide}] as const).map(group=><div key={group.title} className="mt-4"><h4 className="font-bold">{group.title}</h4>{group.items.length===0?<p className="mt-1 text-sm">No offices returned in this group. Check the HUD directory or another ZIP.</p>:<ul className="mt-2 grid gap-2 sm:grid-cols-2">{group.items.map((a,index)=>{const digits=(a.phone||"").replace(/\D/g,"");return <li key={`${a.id}-${index}`} className="rounded-lg border p-3"><strong>{a.name}</strong><p className="mt-1 text-sm">{a.address}</p>{digits.length>=10&&digits.length<=11&&<a className="mt-1 inline-block font-bold underline" href={`tel:${digits}`}>Call {a.phone}</a>}</li>})}</ul>}</div>)}</>}
 </section>;
}
