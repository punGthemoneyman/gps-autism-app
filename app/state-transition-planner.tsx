"use client";

import { useState } from "react";
import { getUsStateName, stateIdeaUrl, usStates, type UsStateCode } from "@/lib/us-states";

const transitionSteps = [
  {
    title: "Gather the records your next team may need",
    detail: "Ask current providers and school staff how to request copies of evaluations, IEP or 504 plans, progress summaries, medication lists, and emergency instructions. Keep your own copies and note who still needs an authorization to share records.",
  },
  {
    title: "Ask the destination Medicaid agency about starting coverage",
    detail: "Medicaid and children’s coverage are state administered. Ask when to apply, what documents are needed, which providers are in network, and how to avoid a gap. Do not assume coverage or a waiver transfers automatically.",
    href: "https://www.medicaid.gov/about-us/where-can-people-get-help-medicaid-chip",
    link: "Open the official state Medicaid and CHIP directory",
  },
  {
    title: "Contact the destination school or early-intervention program",
    detail: "Ask the new state programs, providers, or support teams how to share records, enroll, and plan services. Rules and timelines depend on age, program, and state; confirm them directly before the move.",
    link: "Open the Department of Education’s state contacts",
  },
  {
    title: "Ask about developmental-disability services and local supports",
    detail: "Contact the destination state agency to ask about eligibility, residency rules, applications, waiting lists, and what documentation to bring. An out-of-state approval does not establish eligibility in the destination state.",
    href: "https://acl.gov/programs/aging-and-disability-networks/state-councils-developmental-disabilities",
    link: "Find the destination state developmental-disabilities council",
  },
  {
    title: "Update federal benefits and find local help",
    detail: "If your family receives SSI or another federal benefit, ask Social Security how to report the address change and whether any other action is needed. Use 211 to locate local disability, caregiver, housing, and family supports after you know the new ZIP code.",
    href: "https://www.ssa.gov/ssi",
    link: "Review Social Security SSI information",
    secondHref: "https://www.211.org/",
    secondLink: "Search local support through 211",
  },
  {
    title: "Plan health-care continuity before arrival",
    detail: "Ask current clinicians about records, prescriptions, refills, and referral timing. Contact destination providers and confirm services, insurance acceptance, availability, and waitlists directly.",
  },
];

export function StateTransitionPlanner() {
  const [fromState, setFromState] = useState<UsStateCode | "">("");
  const [toState, setToState] = useState<UsStateCode | "">("");
  const [checked, setChecked] = useState<string[]>([]);
  const destination = toState ? getUsStateName(toState) : "";

  return <section className="my-6 rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:p-6" aria-labelledby="state-transition-title">
    <p className="eyebrow">Planning a move?</p>
    <h2 id="state-transition-title" className="mt-2 text-xl font-extrabold text-[#17446b]">Help plan a move to another state</h2>
    <p className="mt-2 max-w-3xl text-sm text-slate-700">Build a practical checklist for a person’s move between states. Program eligibility, coverage, school or adult services, and application steps can change across state lines. This guide links to official starting points; it does not transfer benefits or determine eligibility.</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-bold">Moving from<select value={fromState} onChange={e=>setFromState(e.target.value as UsStateCode | "")} className="mt-1 block w-full rounded-xl border bg-white p-3 text-base"><option value="">Choose a state</option>{usStates.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
      <label className="text-sm font-bold">Moving to<select value={toState} onChange={e=>setToState(e.target.value as UsStateCode | "")} className="mt-1 block w-full rounded-xl border bg-white p-3 text-base"><option value="">Choose a state</option>{usStates.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
    </div>
    <p className="mt-3 text-sm font-semibold text-teal-900">{!fromState||!toState?"Choose the states you are moving between to build the checklist.":fromState===toState?"You selected the same place for both. Choose a different destination if you are moving.":<><span>Checklist for a move from </span><span className="notranslate">{getUsStateName(fromState)} → {destination}</span><span>.</span></>}</p>
    {fromState&&toState&&fromState!==toState&&<ol className="mt-4 grid gap-3 lg:grid-cols-2">{transitionSteps.map((step,index)=>{
      const id=`move-${index}`;
      const done=checked.includes(id);
      return <li key={id} className="rounded-xl border border-teal-100 bg-white p-4">
        <label className="flex items-start gap-3"><input type="checkbox" checked={done} onChange={e=>setChecked(current=>e.target.checked?[...current,id]:current.filter(value=>value!==id))} className="mt-1 h-4 w-4"/><span><strong>{index+1}. {step.title}</strong><span className="mt-1 block text-sm font-normal text-slate-700">{step.detail}</span></span></label>
        {step.href&&<a className="mt-3 inline-block text-sm font-bold text-[#17446b] underline" href={step.href} target="_blank" rel="noopener noreferrer">{step.link}</a>}
        {index===2&&<a className="mt-3 inline-flex gap-1 text-sm font-bold text-[#17446b] underline" href={stateIdeaUrl(toState)} target="_blank" rel="noopener noreferrer"><span>Open</span><span className="notranslate">{destination}</span><span>IDEA state information</span></a>}
        {step.secondHref&&<a className="ml-4 mt-3 inline-block text-sm font-bold text-[#17446b] underline" href={step.secondHref} target="_blank" rel="noopener noreferrer">{step.secondLink}</a>}
      </li>;
    })}</ol>}
    <p className="mt-3 text-xs text-slate-600">Checklist marks stay in this browser session and are not saved. Use the linked agencies to confirm current rules for your destination.</p>
  </section>;
}
