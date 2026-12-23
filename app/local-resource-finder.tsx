"use client";
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { HousingAgencyResults } from "./housing-agency-results";
import { HealthCenterResults } from "./health-center-results";
import { ParentCenterResults } from "./parent-center-results";
import medicaidContacts from "@/lib/state-medicaid-contacts.json";
import { getUsStateName, usStates, type UsStateCode } from "@/lib/us-states";
import { localResourceDirectories, resourceTopics, type ResourceTopic } from "@/lib/local-resource-directories";

export function LocalResourceFinder({state,zip,onStateChange,onZipChange}:{state:UsStateCode;zip:string;onStateChange:(value:UsStateCode)=>void;onZipChange:(value:string)=>void}) {
 const [topic,setTopic]=useState<ResourceTopic>("All help");
 const medicaid=medicaidContacts[getUsStateName(state) as keyof typeof medicaidContacts];
 const matches=localResourceDirectories.filter(item=>topic==="All help"||item.topics.includes(topic));
 return <section id="local-resource-directories" className="my-6 scroll-mt-24 rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:p-6">
  <h2 className="text-xl font-extrabold text-[#17446b]">Find resources for your area</h2>
  <p className="mt-2 text-slate-700">Choose your state and enter a ZIP code to use throughout Resources.</p>
  <div className="mt-4 grid gap-3 sm:grid-cols-2">
   <label className="text-sm font-bold">State<select value={state} onChange={e=>onStateChange(e.target.value as UsStateCode)} className="mt-1 block w-full rounded-xl border bg-white p-3 text-base">{usStates.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
   <label className="text-sm font-bold">ZIP code<input value={zip} onChange={e=>onZipChange(e.target.value)} inputMode="numeric" autoComplete="postal-code" maxLength={5} placeholder="5-digit ZIP" className="mt-1 block w-full rounded-xl border bg-white p-3 text-base"/></label>
  </div>
  <p className="mt-3 text-sm font-semibold">Resources for {getUsStateName(state)}{zip.length===5?`, ${zip}`:""}</p>
  <p className="mt-2 max-w-4xl text-slate-700">Explore government and nonprofit directories for children, adults, and caregivers. These organizations maintain their own listings. Open a directory and enter your city, county, state{zip?` or ZIP ${zip}`:" or ZIP"} there when asked.</p>
  <p className="mt-2 text-sm text-slate-700">These links are starting points, not a complete list of every local service. Contact each organization to confirm eligibility, fees, services and openings. Your ZIP is not sent automatically when you open a directory.</p>
  <label className="mt-4 block text-sm font-bold" htmlFor="local-resource-topic">What kind of help do you need?</label>
  <select id="local-resource-topic" value={topic} onChange={e=>setTopic(e.target.value as ResourceTopic)} className="mt-1 block w-full max-w-sm rounded-xl border bg-white p-3 text-base">{resourceTopics.map(value=><option key={value}>{value}</option>)}</select>
  {(topic==="All help"||topic==="Education")&&<ParentCenterResults state={state} zip={zip} />}
  {(topic==="All help"||topic==="Health care"||topic==="Financial support")&&medicaid&&<section className="mt-5 rounded-xl border border-teal-200 bg-white p-4" aria-labelledby="medicaid-contact-heading"><h3 id="medicaid-contact-heading" className="text-lg font-bold">{getUsStateName(state)} Medicaid and CHIP contact</h3><p className="mt-1 font-semibold">{medicaid.name}</p><p className="mt-1 text-sm">Ask about coverage, eligibility, applying, and finding providers. This is a state contact, not a local office listing.</p><ul className="mt-2 list-disc pl-5 text-sm">{medicaid.phones.map(phone=><li key={phone}>{phone}</li>)}</ul><p className="mt-2 text-sm">Source checked December 1, 2026: <a href="https://www.medicaid.gov/about-us/where-can-people-get-help-medicaid-chip" target="_blank" rel="noopener noreferrer" className="font-bold underline">CMS state Medicaid and CHIP contacts</a>. Contact details can change; confirm with the source.</p></section>}
  {(topic==="All help"||topic==="Health care")&&<HealthCenterResults state={state} zip={zip} />}
  {(topic==="All help"||topic==="Housing"||topic==="Financial support")&&<HousingAgencyResults state={state} zip={zip} />}
  <div className="mt-4 grid gap-3 md:grid-cols-2">{matches.map(item=><article key={item.name} className="rounded-xl border border-teal-100 bg-white p-4">
   <p className="text-sm font-bold text-[#17446b]">{item.organization} · {item.sector}</p>
   <h3 className="mt-1 text-lg font-bold">{item.name}</h3><p className="mt-2 text-sm text-slate-700">{item.detail}</p>
   <a className="mt-3 inline-flex items-center gap-2 rounded-lg border px-4 py-2 font-bold text-[#17446b]" href={item.url} target="_blank" rel="noopener noreferrer">Open {item.name} <ExternalLink aria-hidden="true" className="h-4 w-4"/></a>
  </article>)}</div>
 </section>;
}
