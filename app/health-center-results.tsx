"use client";
import {useEffect,useState} from "react";
import {getUsStateName,type UsStateCode} from "@/lib/us-states";
type Center={id:number;name:string;address:string;phone:string|null};
type Results={local:Center[];statewide:Center[];partial:boolean;localNext:number|null;stateNext:number|null;sourceUrl:string;retrievedAt:string};
type Group="local"|"statewide";
function unique(items:Center[]){const seen=new Set<string>();return items.filter(item=>{const key=[item.name,item.address,item.phone||""].map(v=>v.trim().toLowerCase().replace(/\s+/g," ")).join("|");if(seen.has(key))return false;seen.add(key);return true;});}
export function HealthCenterResults({state,zip}:{state:UsStateCode;zip:string}){
 const [result,setResult]=useState<{key:string;data:Results|null;status:"ready"|"error"}|null>(null);
 const [more,setMore]=useState<{key:string;group:Group;status:"loading"|"error"}|null>(null);
 const key=`${state}:${zip}`,valid=/^\d{5}$/.test(zip),current=result?.key===key?result:null,status=!valid?"idle":current?.status||"loading",data=current?.data||null;
 useEffect(()=>{
  if(!/^\d{5}$/.test(zip))return;
  const controller=new AbortController();
  fetch(`/api/health-centers?state=${state}&zip=${zip}`,{signal:controller.signal}).then(async response=>{if(!response.ok)throw Error();return await response.json() as Results}).then(data=>{if(!controller.signal.aborted)setResult({key:`${state}:${zip}`,data:{...data,local:unique(data.local),statewide:unique(data.statewide)},status:"ready"})}).catch(()=>{if(!controller.signal.aborted)setResult({key:`${state}:${zip}`,data:null,status:"error"})});
  return ()=>controller.abort();
 },[state,zip]);
 async function loadMore(group:Group){
  if(!data)return;const next=group==="local"?data.localNext:data.stateNext;if(next===null)return;
  const requestKey=key;setMore({key:requestKey,group,status:"loading"});
  try{const params=new URLSearchParams({state,zip,[group==="local"?"localOffset":"stateOffset"]:String(next)});const response=await fetch(`/api/health-centers?${params}`);if(!response.ok)throw Error();const page=await response.json() as Results;
   setResult(old=>old?.key!==requestKey||!old.data?old:{...old,data:{...old.data,[group]:unique([...old.data[group],...page[group]]),[group==="local"?"localNext":"stateNext"]:group==="local"?page.localNext:page.stateNext}});setMore(old=>old?.key===requestKey?null:old);
  }catch{setMore(old=>old?.key===requestKey?{key:requestKey,group,status:"error"}:old);}
 }
 if(status==="idle")return <p className="mt-4 text-sm">Enter a five-digit ZIP above to find health centers.</p>;
 return <section className="mt-5 rounded-xl border border-teal-200 bg-white p-4" aria-labelledby="health-center-heading"><h3 id="health-center-heading" className="text-lg font-bold">Health centers</h3><p className="mt-1 text-sm">HRSA-listed health care sites may offer primary care and referrals. They are not necessarily disability specialists. Contact each center about services, accessibility, costs, insurance and appointments.</p>
 {status==="loading"&&<p role="status" className="mt-3">Searching health centers…</p>}
 {status==="error"&&<p role="alert" className="mt-3">Health center results are unavailable right now. <a href="https://findahealthcenter.hrsa.gov/" target="_blank" rel="noopener noreferrer" className="font-bold underline">Open HRSA’s directory</a> to continue.</p>}
 {data&&<><p className="mt-3 text-xs">Source: <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">Health Resources and Services Administration</a> · retrieved {new Date(data.retrievedAt).toLocaleString()}. Other in-state sites may be far away; location does not establish service area or availability.</p>{([{id:"local",title:`Centers in ZIP ${zip}`,items:data.local,next:data.localNext},{id:"statewide",title:`Other centers in ${getUsStateName(state)}`,items:data.statewide,next:data.stateNext}] as const).map(group=><div key={group.id} className="mt-4"><h4 className="font-bold">{group.title}</h4>{group.items.length===0?<p className="mt-1 text-sm">No centers returned in this group. Check the HRSA directory or another ZIP.</p>:<ul className="mt-2 grid gap-2 sm:grid-cols-2">{group.items.map((center,index)=>{const digits=(center.phone||"").replace(/\D/g,"");return <li key={`${center.id}-${index}`} className="rounded-lg border p-3"><strong>{center.name}</strong><p className="mt-1 text-sm">{center.address}</p>{digits.length>=10&&digits.length<=11&&<a className="mt-1 inline-block font-bold underline" href={`tel:${digits}`}>Call {center.phone}</a>}</li>})}</ul>}{group.next!==null&&<button type="button" className="mt-3 rounded-lg border px-4 py-2 font-bold" disabled={more?.key===key&&more.status==="loading"} onClick={()=>loadMore(group.id)}>Show more {group.id==="local"?"ZIP":"in-state"} centers</button>}{more?.key===key&&more.group===group.id&&more.status==="loading"&&<p role="status">Loading more centers…</p>}{more?.key===key&&more.group===group.id&&more.status==="error"&&<p role="alert">Couldn’t load more centers. Please try again.</p>}</div>)}</>}
 </section>;
}
