"use client";

import { useEffect, useState } from "react";

type Context = "school" | "healthcare" | "ddd" | "family";
const contexts: { id: Context; label: string }[] = [
  { id: "school", label: "School or district" },
  { id: "healthcare", label: "Clinic or healthcare provider" },
  { id: "ddd", label: "Arizona DDD / ALTCS agency" },
  { id: "family", label: "Family-facing organization" },
];

const roleGuides = [
  { title: "Organization owner or administrator", access: "Manage the organization and staff; record access should be separately authorized.", setup: "Verify the organization and its contracting authority. Name an owner and backup administrator. Keep invitations, offboarding, and access reviews under organization control." },
  { title: "Teacher or school counselor", access: "School records should be limited to school-authorized staff with a legitimate educational interest.", setup: "Have the school determine who qualifies, what the person needs, and whether the vendor agreement and any required consent cover the sharing." },
  { title: "Doctor, nurse, or healthcare provider", access: "Healthcare access depends on the provider organization and data flow, not the job title alone.", setup: "Confirm whether the customer is a HIPAA covered entity and whether GPS Autism is acting as its business associate. Set clinical access through the customer’s role policy." },
  { title: "Therapist or outside counselor", access: "An outside provider is not automatically a school official or entitled to school records.", setup: "Confirm the specific sharing authority and purpose before linking school and clinical information. A provider’s own professional and employer rules still apply." },
  { title: "Paid caregiver or direct-care worker", access: "A caregiver’s employer and program determine applicable privacy, training, and service requirements.", setup: "The agency should verify the worker’s status and assign only the people and information needed for their work. GPS Autism does not certify caregiver qualifications." },
  { title: "Parent or legal guardian", access: "Family relationship alone should not be treated as proof of legal authority or permission for every record.", setup: "Verify who can act for the person, record the scope of any sharing decision, and provide a way to review or change permissions." },
  { title: "Autistic adult or eligible student", access: "For education records, FERPA rights transfer to the student at 18 or upon attending postsecondary school at any age.", setup: "Support the person as the primary decision maker and make helpers’ access specific, understandable, and revocable." },
  { title: "Family member, mentor, or volunteer", access: "A support role by itself does not authorize access to school or clinical records.", setup: "Start with no protected-record access. Add only the access the authorized person or organization has approved." },
];

const buildStatus = [
  { item: "Organization owner and delegated administrator", status: "Partial", detail: "The owner can delegate an Organization administrator. That administrator can manage staff and person assignments, but cannot transfer ownership, delete the workspace, or delegate another administrator." },
  { item: "Staff invitations and offboarding", status: "Partial", detail: "Email-bound invitations, revocation, and removal work in this organization. Revoke/removal also closes person assignments. There is no single offboarding control that spans multiple organizations." },
  { item: "Caseload assignment", status: "Partial", detail: "An owner or delegated administrator can assign active staff to specific people and an allowed work area, and revoke that assignment." },
  { item: "Person-level record permissions", status: "Partial", detail: "Organization members see assigned profiles, photos, and person-linked timeline records. Access is still broad within an assigned profile; there are no fine-grained field/category controls. Unlinked/legacy records are hidden from non-owner members." },
  { item: "Consent and authority records", status: "Partial", detail: "An owner or delegated administrator can record the organization’s asserted authority, person, staff recipient, area, purpose, expiry, and withdrawal. This is an auditable attestation only: GPS Autism does not verify identity, authority, signatures, or source documents, and it is not legal consent." },
  { item: "Role-specific pages", status: "Partial", detail: "Teacher, caregiver, and clinical role pages apply broad area scopes. Institution policy, credential checks, and fine-grained data categories are not enforced." },
  { item: "Audit, export, retention, and deletion", status: "Partial", detail: "Owners and administrators can review the latest 100 activity events; owners can delete the workspace. The saved retention date is a reminder only; full audit export, automated retention, and deletion verification across all storage still need work." },
];

const requirements: Record<Context, { title: string; points: string[]; links: { label: string; href: string }[] }> = {
  school: {
    title: "School requirements to resolve before using student records",
    points: [
      "The school decides whether GPS Autism is performing an institutional service and remains in direct control of education records shared with the vendor.",
      "Document the permitted purpose, staff eligibility, access scope, subcontractors, retention, deletion, and incident handling in the school agreement.",
      "Use the correct FERPA/IDEA consent path when a disclosure exception does not apply. A parent permission draft in the app is not legal authorization.",
      "For children under 13, COPPA school consent is limited to the educational context and cannot authorize unrelated commercial use.",
      "For Arizona school-purpose use, prevent targeted advertising and sale of student data; support reasonable security, school-requested deletion, and notice of material privacy-policy changes.",
    ],
    links: [
      { label: "FERPA school official criteria", href: "https://studentprivacy.ed.gov/faq/who-school-official-under-ferpa" },
      { label: "IDEA consent rule", href: "https://sites.ed.gov/idea/regs/b/f/300.622" },
      { label: "FTC COPPA school guidance", href: "https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions" },
      { label: "Arizona student-data law", href: "https://www.azleg.gov/ars/15/01046.htm" },
    ],
  },
  healthcare: {
    title: "Healthcare requirements to resolve before using patient records",
    points: [
      "Determine whether the customer is a HIPAA covered entity and whether GPS Autism is acting as a business associate for the specific data flow.",
      "If a BAA is required, agree on permitted uses, safeguards, incident reporting, subcontractors, individual rights support, and return or destruction at termination.",
      "Complete and maintain an ePHI risk analysis and risk-management process; confirm the hosting, file, AI, analytics, and support vendors fit the approved data flow.",
      "Use the customer’s role-based access policy. Do not treat every clinician or employee as needing every record.",
      "Confirm each provider’s employer procedures and applicable license, documentation, and professional-practice rules outside the app.",
    ],
    links: [
      { label: "HHS: covered entities and business associates", href: "https://www.hhs.gov/hipaa/for-professionals/covered-entities/index.html" },
      { label: "HHS: business associate contracts", href: "https://www.hhs.gov/hipaa/for-professionals/covered-entities/sample-business-associate-agreement-provisions/index.html" },
      { label: "HHS: security risk analysis", href: "https://www.hhs.gov/hipaa/for-professionals/security/guidance/guidance-risk-analysis/index.html" },
    ],
  },
  ddd: {
    title: "Arizona DDD / ALTCS agency requirements to resolve",
    points: [
      "Confirm the agency’s DDD/ALTCS contracts, service model, and obligations; requirements differ by service and worker arrangement.",
      "For covered ALTCS home-based direct-care services, AHCCCS requires competency testing within 90 days of hire unless an exemption applies. Agencies may use an approved training program or contract with one.",
      "The agency—not GPS Autism—must verify training, worker eligibility, and any required background or program checks.",
      "Provide workers access only to assigned people and the information needed for the authorized service. Keep payroll and employer-only functions away from unrelated roles.",
    ],
    links: [
      { label: "AHCCCS Direct Care Worker program", href: "https://www.azahcccs.gov/dcw" },
      { label: "AHCCCS direct-care agency guidance", href: "https://www.azahcccs.gov/PlansProviders/CurrentProviders/DCW/DCSAInfo.html" },
      { label: "Arizona DDD provider directory", href: "https://ddd.azdes.gov/Organization/DDD/DDDProviderSearch" },
    ],
  },
  family: {
    title: "Family-facing organization requirements to resolve",
    points: [
      "Identify whether the organization is acting for a school, healthcare provider, state program, or directly for a family; that determines which contract and privacy rules may apply.",
      "Explain what is collected, why, who receives it, how long it is kept, and how a person can review or request changes to their information.",
      "Verify parental or guardian authority and support the adult user’s own choices. Do not treat an invitation or relationship label as consent.",
      "Keep support, education, and clinical information in separate permission scopes unless the authorized parties approve the specific sharing.",
      "If the service collects personal information online from children under 13, assess COPPA and implement the applicable notice, consent, review, and deletion steps.",
    ],
    links: [
      { label: "FTC COPPA guidance", href: "https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions" },
      { label: "FERPA parent and eligible-student rights", href: "https://studentprivacy.ed.gov/faq/what-ferpa" },
      { label: "NIST Cybersecurity Framework 2.0", href: "https://csrc.nist.gov/pubs/cswp/29/the-cybersecurity-framework-csf-20/final" },
    ],
  },
};

type SetupData={profiles:{id:string;name:string}[];members:{id:string;email:string;role:string;scope:string;active:number}[];access:{id:string;profile:string;email:string;scope:string;grantedBy:string;created:number;revokedAt:number|null;authorizationCurrent:number}[];authorizations:{id:string;profile:string;authorizerName:string;authorizerEmail:string;authorityType:string;recipientEmail:string;scope:string;purpose:string;expiresAt:number;status:string;created:number;withdrawnAt:number|null}[];settings?:{context:string;agreementStatus:string;retentionReviewAt:number|null}|null};
const field="mt-2 block w-full rounded-xl border border-slate-300 bg-white p-3";
export function InstitutionSetup({space}:{space:string}) {
  const [selected, setSelected] = useState<Context>("school");
  const [now, setNow] = useState<number | null>(null);
  const [data,setData]=useState<SetupData|null>(null),[profile,setProfile]=useState(""),[email,setEmail]=useState(""),[scope,setScope]=useState("School"),[authProfile,setAuthProfile]=useState(""),[authRecipient,setAuthRecipient]=useState(""),[authScope,setAuthScope]=useState("School"),[authorizerName,setAuthorizerName]=useState(""),[authorizerEmail,setAuthorizerEmail]=useState(""),[authorityType,setAuthorityType]=useState("Parent or guardian"),[purpose,setPurpose]=useState(""),[expiry,setExpiry]=useState(()=>new Date(Date.now()+90*86400000).toISOString().slice(0,10)),[authorizationChecked,setAuthorizationChecked]=useState(false),[agreementStatus,setAgreementStatus]=useState("Not reviewed"),[retentionDate,setRetentionDate]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const current = requirements[selected];
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),60_000);return()=>window.clearInterval(timer);},[]);
  async function refresh(){const r=await fetch("/api/institution?space="+encodeURIComponent(space),{cache:"no-store"});const d=await r.json() as SetupData&{error?:string};if(!r.ok)throw Error(d.error||"Organization setup unavailable.");setNow(Date.now());setData(d);if(d.settings){setSelected(d.settings.context as Context);setAgreementStatus(d.settings.agreementStatus);setRetentionDate(d.settings.retentionReviewAt?new Date(d.settings.retentionReviewAt).toISOString().slice(0,10):"")}setProfile(v=>d.profiles.some(p=>p.id===v)?v:d.profiles[0]?.id||"");setAuthProfile(v=>d.profiles.some(p=>p.id===v)?v:d.profiles[0]?.id||"");setEmail(v=>d.members.some(m=>m.email===v&&m.active)?v:d.members.find(m=>m.active)?.email||"");setAuthRecipient(v=>d.members.some(m=>m.email===v&&m.active)?v:d.members.find(m=>m.active)?.email||"");}
  useEffect(()=>{void Promise.resolve().then(()=>refresh()).catch(e=>setError(e.message));},[space]);
  async function save(payload:object,message:string){setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/institution",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});const d=await r.json() as {error?:string};if(!r.ok)throw Error(d.error||"Institution update failed.");await refresh();setNotice(message)}catch(e){setError(e instanceof Error?e.message:"Institution update failed.")}finally{setBusy(false)}}
  return <div className="space-y-5">
    <section className="card space-y-4">
      <p className="eyebrow">Organization owner or delegated administrator</p>
      <h2 className="text-2xl font-extrabold text-[#17446b]">Institution setup</h2>
      <p>This guide helps your organization plan access and privacy by role. It is not a compliance certification, legal advice, or an authorization to share records. Use fictional information in this beta.</p>
      <label className="block font-bold">Which organization are you setting up?<select className={field} value={selected} onChange={e=>setSelected(e.target.value as Context)}>{contexts.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="block font-bold">Customer agreement review status<select className={field} value={agreementStatus} onChange={e=>setAgreementStatus(e.target.value)}>{["Not reviewed","Under review","Approved by customer","Not approved"].map(x=><option key={x}>{x}</option>)}</select><span className="mt-1 block text-xs font-normal text-slate-600">This records your organization’s reported status. It does not validate or approve a contract.</span></label><label className="block font-bold">Next retention review date<input type="date" className={field} value={retentionDate} onChange={e=>setRetentionDate(e.target.value)}/><span className="mt-1 block text-xs font-normal text-slate-600">Reminder only; automatic retention or deletion is not configured.</span></label></div>
      <button type="button" disabled={busy} onClick={()=>void save({action:"settings",space,context:selected,agreementStatus,retentionReviewAt:retentionDate?new Date(retentionDate+"T12:00:00").getTime():null},"Organization planning settings saved.")} className="rounded-xl bg-[#17446b] px-4 py-2 font-bold text-white disabled:opacity-50">Save organization planning settings</button>
      {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}{notice&&<p role="status" className="rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}
      <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-950">Person assignments now gate organization profile, photo, and person-linked timeline access. An assigned person’s profile is still broadly visible, and several other safeguards remain partial. Do not put real school, health, or service records in an Organization workspace yet.</p>
    </section>
    <section className="card space-y-4">
      <h3 className="text-xl font-bold">Record the organization’s sharing authorization</h3>
      <p>This records who your organization says authorized a specific person, staff recipient, area, purpose and expiry. The app does not verify identity, legal authority, signatures, or source documents. Check the required authorization outside GPS Autism before recording it.</p>
      {!data?<p>Loading authorization records…</p>:<>
       <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void save({action:"record-authorization",space,profile:authProfile,authorizerName,authorizerEmail,authorityType,recipientEmail:authRecipient,scope:authScope,purpose,expiresAt:new Date(expiry+"T23:59:59").getTime(),acknowledged:authorizationChecked},"Authorization record saved. It is an organization attestation, not verified legal consent.");setAuthorizationChecked(false)}}>
        <label className="font-bold">Person<select required className={field} value={authProfile} onChange={e=>setAuthProfile(e.target.value)}>{data.profiles.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="font-bold">Who the organization says authorized sharing<select className={field} value={authorityType} onChange={e=>setAuthorityType(e.target.value)}>{["Self advocate","Parent or guardian","School representative","Healthcare representative","Agency representative","Other authorized representative"].map(x=><option key={x}>{x}</option>)}</select></label>
        <label className="font-bold">Authorizer name<input required minLength={2} maxLength={100} className={field} value={authorizerName} onChange={e=>setAuthorizerName(e.target.value)}/></label>
        <label className="font-bold">Authorizer email<input required type="email" maxLength={254} className={field} value={authorizerEmail} onChange={e=>setAuthorizerEmail(e.target.value)}/></label>
        <label className="font-bold">Staff recipient<select required className={field} value={authRecipient} onChange={e=>{setAuthRecipient(e.target.value);const m=data.members.find(x=>x.email===e.target.value);if(m)setAuthScope(m.scope==="All"?"Home":m.scope)}}>{data.members.filter(m=>m.active).map(m=><option key={m.id} value={m.email}>{m.email} · {m.role}</option>)}</select></label>
        <label className="font-bold">Area<select className={field} value={authScope} onChange={e=>setAuthScope(e.target.value)}>{(data.members.find(m=>m.email===authRecipient)?.scope==="All"?["Home","School","Therapy"]:[data.members.find(m=>m.email===authRecipient)?.scope||"Home"]).map(x=><option key={x}>{x}</option>)}</select></label>
        <label className="font-bold">Purpose<textarea required minLength={10} maxLength={300} className={field} value={purpose} onChange={e=>setPurpose(e.target.value)} placeholder="Why this specific staff member needs this person's information"/></label>
        <label className="font-bold">Expires on<input required type="date" className={field} value={expiry} onChange={e=>setExpiry(e.target.value)}/></label>
        <label className="sm:col-span-2 flex items-start gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" required checked={authorizationChecked} onChange={e=>setAuthorizationChecked(e.target.checked)}/>I verified the required authority and source documentation outside this app, and I am authorized to record this sharing basis. GPS Autism has not verified it.</label>
        <button disabled={busy||!data.profiles.length||!data.members.some(m=>m.active)} className="rounded-xl bg-[#17446b] px-4 py-2 font-bold text-white disabled:opacity-50">Save authorization record</button>
       </form>
       <div className="space-y-2">{data.authorizations.map(a=>{const current=a.status==="Active"&&now!==null&&a.expiresAt>now;return <article key={a.id} className="flex flex-wrap items-start gap-3 rounded-xl border p-3"><div className="min-w-0 flex-1"><p className="font-bold">{data.profiles.find(p=>p.id===a.profile)?.name||"Removed person"} · {a.recipientEmail} · {a.scope}</p><p className="text-sm">Authorized by {a.authorizerName} ({a.authorityType}) · {a.purpose}</p><p className="text-sm">{current?"Current according to the organization":"Expired or withdrawn"} · expires {new Date(a.expiresAt).toLocaleDateString()}</p></div>{current&&<button type="button" disabled={busy} onClick={()=>void save({action:"withdraw-authorization",space,id:a.id},"Authorization withdrawn and matching access revoked.")} className="rounded-lg border px-3 py-2 text-sm font-bold">Withdraw and revoke access</button>}</article>})}</div>
      </>}
    </section>
    <section className="card space-y-4">
      <h3 className="text-xl font-bold">Assign people to staff</h3>
      <p>In this organization, staff see a person’s profile only after the owner assigns that person to them. Assignment is limited to the staff member’s existing area. This beta does not yet filter every kind of record by smaller data categories, so use fictional data only.</p>
      {!data?<p>Loading staff and people…</p>:<>
       {!data.profiles.length&&<p>Add people from the Patient profile page before assigning staff.</p>}
       {!data.members.some(m=>m.active)&&<p>Invite staff from the Access page before assigning them.</p>}
       {!!data.profiles.length&&!!data.members.some(m=>m.active)&&<div className="grid gap-3 sm:grid-cols-3"><label className="font-bold">Person<select className={field} value={profile} onChange={e=>setProfile(e.target.value)}>{data.profiles.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="font-bold">Active staff member<select className={field} value={email} onChange={e=>{setEmail(e.target.value);const m=data.members.find(x=>x.email===e.target.value);if(m)setScope(m.scope==="All"?"Home":m.scope)}}>{data.members.filter(m=>m.active).map(m=><option key={m.id} value={m.email}>{m.email} · {m.role}</option>)}</select></label><label className="font-bold">Allowed work area<select className={field} value={scope} onChange={e=>setScope(e.target.value)}>{(data.members.find(m=>m.email===email)?.scope==="All"?["Home","School","Therapy"]:[data.members.find(m=>m.email===email)?.scope||"Home"]).map(x=><option key={x}>{x}</option>)}</select></label></div>}
       {!!data.profiles.length&&!!data.members.some(m=>m.active)&&<button type="button" disabled={busy||!profile||!email} onClick={()=>void save({action:"grant-person",space,profile,email,scope},"Staff assignment saved.")} className="rounded-xl border border-[#17446b] px-4 py-2 font-bold text-[#17446b] disabled:opacity-50">Assign staff to person</button>}
       <div className="space-y-2">{data.access.filter(a=>!a.revokedAt).map(a=><div key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3"><p className="flex-1">{data.profiles.find(p=>p.id===a.profile)?.name||"Removed person"} · {a.email} · {a.scope} · {a.authorizationCurrent?"Current authorization":"No current authorization"}</p><button type="button" disabled={busy} onClick={()=>void save({action:"revoke-person",space,profile:a.profile,email:a.email},"Person assignment revoked.")} className="rounded-lg border px-3 py-2 text-sm font-bold">Revoke assignment</button></div>)}</div>
      </>}
    </section>
    <section className="card space-y-4">
      <h3 className="text-xl font-bold">{current.title}</h3>
      <ul className="list-disc space-y-2 pl-6">{current.points.map(point=><li key={point}>{point}</li>)}</ul>
      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t pt-4">{current.links.map(link=><a key={link.href} className="font-semibold text-[#17446b] underline" href={link.href} target="_blank" rel="noreferrer">{link.label}</a>)}</div>
    </section>
    <section className="card space-y-4">
      <h3 className="text-xl font-bold">Set up each care-team role</h3>
      <p>Use these role notes when deciding whom to invite. A role label alone does not establish legal authority or access.</p>
      <div className="grid gap-3 md:grid-cols-2">{roleGuides.map(role=><article key={role.title} className="rounded-xl border border-slate-200 p-4"><h4 className="font-bold text-[#17446b]">{role.title}</h4><p className="mt-2 text-sm"><strong>Access:</strong> {role.access}</p><p className="mt-2 text-sm"><strong>Setup:</strong> {role.setup}</p></article>)}</div>
    </section>
    <section className="card space-y-4">
      <h3 className="text-xl font-bold">Recommended setup: what works and what still needs to be built</h3>
      <p>These are the product requirements for an institutional rollout. The status reflects working app controls and remaining gaps.</p>
      <div className="space-y-3">{buildStatus.map(row=><article key={row.item} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold">{row.item}</h4><span className={`rounded-full px-3 py-1 text-sm font-bold ${row.status==="Not built"?"bg-red-100 text-red-900":row.status==="Partial"||row.status==="Draft only"?"bg-amber-100 text-amber-950":"bg-green-100 text-green-900"}`}>{row.status}</span></div><p className="mt-2 text-sm">{row.detail}</p></article>)}</div>
      <p className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-900">Institutional go-live gate: this beta is not ready for real student, patient, or service records. Organization-level setup and limited person-level access controls now exist, but fine-grained record permissions, verified authorization, retention automation, complete data deletion checks, and independent security/legal review are still outstanding.</p>
    </section>
    <section className="card space-y-3">
      <h3 className="text-xl font-bold">Recommended launch order</h3>
      <ol className="list-decimal space-y-2 pl-6">
        <li>Identify the organization, records, program, and intended use.</li>
        <li>Have the organization approve the contract, consent path, vendors, and retention rules.</li>
        <li>Invite staff with individual accounts and the narrowest role and area needed.</li>
        <li>Test a full fictional workflow, including staff offboarding, access removal, export, and deletion.</li>
        <li>Move to real records only after the customer’s legal and security reviewers approve the actual configuration.</li>
      </ol>
    </section>
  </div>;
}
