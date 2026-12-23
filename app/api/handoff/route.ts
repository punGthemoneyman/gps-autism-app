import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { specialties, scopesForRole } from "@/lib/care-policy";
import { sendInvitationEmail } from "@/lib/invitation-email";

const uuid=z.string().uuid();
const professionalRoles=["Caregiver","Paid caregiver","Teacher","School administrator","Nurse","Therapist","ABA provider","Speech therapist","Occupational therapist","Physical therapist","Doctor / healthcare provider","Counselor","DDD / support coordinator","Administrator"] as const;
const input=z.discriminatedUnion("action",[
 z.object({action:z.literal("request"),patientName:z.string().trim().min(2).max(120),accountEmail:z.string().trim().email().max(254),role:z.enum(professionalRoles),scope:z.enum(["Home","School","Therapy"]),specialty:z.enum(specialties),confirmedAuthorized:z.literal(true)}),
 z.object({action:z.literal("accept"),id:uuid,scope:z.enum(["Home","School","Therapy"])}),
 z.object({action:z.literal("decline"),id:uuid}),
 z.object({action:z.literal("cancel"),id:uuid})
]);
const json=(data:unknown,status=200)=>profileJson(data,status);
async function ensureTable(){await rawDb().prepare(`CREATE TABLE IF NOT EXISTS care_handoff_requests (
 id TEXT PRIMARY KEY NOT NULL, space TEXT NOT NULL, profile TEXT NOT NULL, manager_space TEXT NOT NULL, manager_profile TEXT NOT NULL, requester_id TEXT NOT NULL,
 requester_email TEXT NOT NULL, role TEXT NOT NULL, scope TEXT NOT NULL, specialty TEXT NOT NULL,
 created INTEGER NOT NULL, expires INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'Pending', decided_at INTEGER,
 UNIQUE(space,profile,requester_email,status)
)`).run();}
export async function GET(req:Request){
 const u=await profileIdentity(); if(!u)return json({error:"Sign in required."},401);
 try{
  await ensureTable();
  const db=rawDb(),id=new URL(req.url).searchParams.get("id");
  const rows=await db.prepare(`SELECT r.id,r.role,r.scope,r.specialty,r.created,r.expires,r.requester_email,p.name AS patient_name,mspace.name AS organization_name
    FROM care_handoff_requests r JOIN care_spaces s ON s.id=r.space JOIN care_spaces mspace ON mspace.id=r.manager_space JOIN patient_profiles p ON p.id=r.profile AND p.space=r.space
    WHERE s.owner=? AND r.status='Pending' AND r.expires>? ${id?"AND r.id=?":""} ORDER BY r.created DESC LIMIT 50`).bind(...(id?[u.id,Date.now(),id]:[u.id,Date.now()])).all();
  return json({requests:rows.results});
 }catch{return json({error:"Handoff requests could not be loaded."},503);}
}

export async function POST(req:Request){
 const u=await profileIdentity();if(!u)return json({error:"Sign in required."},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return json({error:"Invalid origin."},403);
 const parsed=input.safeParse(await req.json().catch(()=>null));if(!parsed.success)return json({error:"Check the handoff details."},400);
 const d=parsed.data,db=rawDb(),now=Date.now();
 try{
  await ensureTable();
  if(d.action==="request"){
   const role=d.role as string;
   const preference=await db.prepare("SELECT role,specialty FROM team_preferences WHERE user_id=?").bind(u.id).first<{role:string;specialty:string}>();
   if(!preference||preference.role!==role)return json({error:"Set your professional role in your GPS dashboard before requesting a connection."},403);
   if(!scopesForRole(role).includes(d.scope))return json({error:"That work area does not match this professional role."},400);
   if(d.accountEmail.toLowerCase()===u.email)return json({error:"Use the family account holder’s email address."},400);
   const managerAssignment=await db.prepare(`SELECT p.id AS profile,s.id AS space FROM patient_profiles p JOIN care_spaces s ON s.id=p.space
     JOIN care_profile_access x ON x.space=p.space AND x.profile=p.id AND lower(x.email)=lower(?) AND x.scope=? AND x.revoked_at IS NULL
     JOIN care_members m ON m.space=x.space AND lower(m.email)=lower(x.email) AND m.active=1 AND m.role=? AND m.scope=x.scope
     JOIN institution_authorizations z ON z.space=x.space AND z.profile=x.profile AND lower(z.recipient_email)=lower(x.email) AND z.scope=x.scope AND z.status='Active' AND z.expires_at>?
     WHERE s.type='Organization' AND lower(trim(p.name))=lower(trim(?)) LIMIT 1`).bind(u.email,d.scope,role,now,d.patientName).first<{profile:string;space:string}>();
   if(!managerAssignment)return json({error:"Your organization has not assigned this patient to your account in GPS Autism. Ask your manager or administrator to add the patient and authorize your role before requesting a family connection."},403);
   const match=await db.prepare(`SELECT p.id AS profile,s.id AS space,s.owner_email FROM patient_profiles p JOIN care_spaces s ON s.id=p.space
     WHERE s.type='Family' AND lower(s.owner_email)=lower(?) AND lower(trim(p.name))=lower(trim(?)) LIMIT 2`).bind(d.accountEmail,d.patientName).all<{profile:string;space:string;owner_email:string}>();
   // Identical generic response avoids telling a requester whether a family account exists.
   if(match.results.length!==1)return json({sent:true,message:"If the details match an account, its account holder will receive a request to review."},202);
   const {profile,space,owner_email}=match.results[0];
   const existing=await db.prepare(`SELECT 1 FROM care_members WHERE space=? AND lower(email)=lower(?) AND active=1`).bind(space,u.email).first();
   if(existing)return json({error:"You already have a connection to this family. Ask the account holder to update your access."},409);
   const id=crypto.randomUUID(),expires=now+7*86400000;
   await db.prepare(`INSERT INTO care_handoff_requests(id,space,profile,manager_space,manager_profile,requester_id,requester_email,role,scope,specialty,created,expires,status)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'Pending') ON CONFLICT(space,profile,requester_email,status) DO UPDATE SET manager_space=excluded.manager_space,manager_profile=excluded.manager_profile,role=excluded.role,scope=excluded.scope,specialty=excluded.specialty,created=excluded.created,expires=excluded.expires`)
    .bind(id,space,profile,managerAssignment.space,managerAssignment.profile,u.id,u.email,role,d.scope,d.specialty,now,expires).run();
   await db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),space,u.email,"Professional confirmed authorization before patient lookup and requested a care handoff",now).run();
   const saved=await db.prepare("SELECT id FROM care_handoff_requests WHERE space=? AND profile=? AND lower(requester_email)=lower(?) AND status='Pending'").bind(space,profile,u.email).first<{id:string}>();
   const path="/join?handoff="+saved!.id;
   const emailSent=await sendInvitationEmail({to:owner_email||d.accountEmail,link:new URL(path,req.url).toString(),expires});
   return json({sent:true,emailSent,message:"Request sent for the account holder to review."},202);
  }
  const r=await db.prepare(`SELECT r.*,s.owner,s.owner_email,s.type FROM care_handoff_requests r JOIN care_spaces s ON s.id=r.space WHERE r.id=? AND r.status='Pending' AND r.expires>?`).bind(d.id,now).first<{space:string;profile:string;manager_space:string;manager_profile:string;requester_id:string;requester_email:string;role:string;scope:string;specialty:string;owner:string;owner_email:string;type:string}>();
  if(!r)return json({error:"This handoff request has expired or was already handled."},409);
  if(d.action==="cancel"){
   if(r.requester_id!==u.id)return json({error:"Only the person who sent this request can cancel it."},403);
   await db.prepare("UPDATE care_handoff_requests SET status='Canceled',decided_at=? WHERE id=? AND requester_id=? AND status='Pending'").bind(now,d.id,u.id).run();return json({saved:true});
  }
  if(r.owner!==u.id)return json({error:"Only this family account holder can review the request."},403);
  if(d.action==="decline"){
   await db.prepare("UPDATE care_handoff_requests SET status='Declined',decided_at=? WHERE id=? AND status='Pending'").bind(now,d.id).run();
   await db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),r.space,u.email,"Declined care handoff request",now).run();return json({saved:true});
  }
  if(!scopesForRole(r.role).includes(d.scope))return json({error:"Choose an area allowed for this professional role."},400);
  const stillAssigned=await db.prepare(`SELECT 1 FROM care_spaces s JOIN care_profile_access x ON x.space=s.id AND x.profile=? AND lower(x.email)=lower(?) AND x.scope=? AND x.revoked_at IS NULL
    JOIN care_members m ON m.space=x.space AND lower(m.email)=lower(x.email) AND m.active=1 AND m.role=? AND m.scope=x.scope
    JOIN institution_authorizations z ON z.space=x.space AND z.profile=x.profile AND lower(z.recipient_email)=lower(x.email) AND z.scope=x.scope AND z.status='Active' AND z.expires_at>?
    WHERE s.id=? AND s.type='Organization'`).bind(r.manager_profile,r.requester_email,r.scope,r.role,now,r.manager_space).first();
  if(!stillAssigned)return json({error:"The professional’s organization assignment is no longer active, so this connection cannot be approved. Ask their manager to assign the patient again."},409);
  const membership=await db.prepare("SELECT id,role,scope FROM care_members WHERE space=? AND lower(email)=lower(?) AND active=1").bind(r.space,r.requester_email).first<{id:string;role:string;scope:string}>();
  if(membership&&membership.role!==r.role)return json({error:"This professional already has a different role here. Remove the old membership before approving a new role."},409);
  const result=await db.batch([
   db.prepare("UPDATE care_handoff_requests SET status='Provisioning',scope=?,decided_at=? WHERE id=? AND status='Pending'").bind(d.scope,now,d.id),
   db.prepare(`INSERT INTO care_members(id,space,email,role,scope,active,specialty) SELECT ?,space,requester_email,role,?,1,specialty FROM care_handoff_requests WHERE id=? AND status='Provisioning' ON CONFLICT(space,email) DO UPDATE SET role=excluded.role,scope=excluded.scope,active=1,specialty=excluded.specialty`).bind(membership?.id||crypto.randomUUID(),d.scope,d.id),
   db.prepare("INSERT INTO care_profile_access(id,space,profile,email,scope,granted_by,created) SELECT ?,space,profile,requester_email,?, ?, decided_at FROM care_handoff_requests WHERE id=? AND status='Provisioning' ON CONFLICT(space,profile,email) DO UPDATE SET scope=excluded.scope,granted_by=excluded.granted_by,created=excluded.created,revoked_at=NULL").bind(crypto.randomUUID(),d.scope,u.email,d.id),
   db.prepare(`INSERT INTO institution_authorizations(id,space,profile,authorizer_name,authorizer_email,authority_type,recipient_email,scope,purpose,expires_at,status,recorded_by,created)
     SELECT ?,space,profile,'Family account holder',?,'Parent or adult account holder',requester_email,?,'Approved professional care-team handoff',?,'Active',?,decided_at FROM care_handoff_requests r WHERE r.id=? AND r.status='Provisioning' AND NOT EXISTS(SELECT 1 FROM institution_authorizations z WHERE z.space=r.space AND z.profile=r.profile AND lower(z.recipient_email)=lower(r.requester_email) AND z.scope=? AND z.status='Active' AND z.expires_at>?)`)
     .bind(crypto.randomUUID(),r.owner_email||u.email,d.scope,now+90*86400000,u.email,d.id,d.scope,now),
   db.prepare("INSERT INTO care_audit(id,space,actor,action,created) SELECT ?,space,?,'Approved care handoff for one patient profile and '||?||' access',decided_at FROM care_handoff_requests WHERE id=? AND status='Provisioning'").bind(crypto.randomUUID(),u.email,d.scope,d.id),
   db.prepare("UPDATE care_handoff_requests SET status='Accepted' WHERE id=? AND status='Provisioning'").bind(d.id)
  ]);
  if(!result[0].meta.changes)return json({error:"This handoff request was already handled."},409);
  return json({saved:true,space:r.space});
 }catch{return json({error:"The handoff could not be saved. Please retry."},503);}
}
