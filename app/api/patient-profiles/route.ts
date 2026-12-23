import { z } from "zod";
import { env } from "cloudflare:workers";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { canWriteRecords, validGrantSql } from "@/lib/care-policy";
import { developmentalConditionIds } from "@/lib/developmental-conditions";

const uuid=z.string().uuid(), field=z.string().trim().max(2000);
const profile=z.object({name:z.string().trim().min(1).max(120),age:z.string().trim().max(20),diagnoses:z.array(z.enum(developmentalConditionIds)).max(10),overview:field,communication:field,strengths:field,needs:field,routines:field,safety:field,medications:field,medicalCare:field,medicationsAudience:z.enum(["Team","Parent"]),medicalCareAudience:z.enum(["Team","Parent"]),supports:field,goals:field,journey:field,privateNotes:field}).strict();
const input=z.discriminatedUnion("action",[
 z.object({action:z.literal("create"),space:uuid,profile}),
 z.object({action:z.literal("edit"),space:uuid,id:uuid,profile}),
 z.object({action:z.literal("update"),space:uuid,id:uuid,kind:z.union([z.enum(["Observation","Accomplishment","Goal progress","Safety update","Support need"]),z.array(z.enum(["Observation","Accomplishment","Goal progress","Safety update","Support need"])).min(1).max(5)]),area:z.union([z.enum(["Home","School","Therapy"]),z.array(z.enum(["Home","School","Therapy"])).min(1).max(3)]),body:z.string().trim().min(1).max(2000)})
]);
const deletion=z.object({space:uuid,id:uuid}).strict();
type User={id:string;email:string};
async function access(space:string,u:User){
 const db=rawDb(),row=await db.prepare("SELECT owner,type FROM care_spaces WHERE id=?").bind(space).first<{owner:string;type:string}>();
 if(!row)return null;
 if(row.owner===u.id)return {owner:true,canEdit:true,private:true,role:"Owner",scope:"All",type:row.type,maxProfiles:row.type==="Family"?10:100};
 const m=await db.prepare(`SELECT role,scope FROM care_members WHERE space=? AND email=? AND active=1 AND ${validGrantSql()}`).bind(space,u.email).first<{role:string;scope:string}>();
 return m?{owner:false,canEdit:m.role==="Parent / guardian"&&m.scope==="All",private:m.role==="Parent / guardian"&&m.scope==="All",role:m.role,scope:m.scope,type:row.type,maxProfiles:row.type==="Family"?10:100}:null;
}
export async function GET(req:Request){
 const u=await profileIdentity();if(!u)return profileJson({error:"Sign in required."},401);
 const space=new URL(req.url).searchParams.get("space");if(!uuid.safeParse(space).success)return profileJson({error:"Invalid workspace."},400);
 try{
  const a=await access(space!,u);if(!a)return profileJson({error:"Workspace access denied."},403);
  const db=rawDb();
  const hasProfileGrants=!a.owner&&(a.type==="Organization"||!!await db.prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(space,u.email).first());
  const assignedIds=!hasProfileGrants?null:(await db.prepare("SELECT x.profile FROM care_profile_access x WHERE x.space=? AND lower(x.email)=lower(?) AND x.scope=? AND x.revoked_at IS NULL AND EXISTS(SELECT 1 FROM institution_authorizations z WHERE z.space=x.space AND z.profile=x.profile AND lower(z.recipient_email)=lower(x.email) AND z.scope=x.scope AND z.status='Active' AND z.expires_at>?)").bind(space,u.email,a.scope,Date.now()).all<{profile:string}>()).results.map(row=>row.profile);
  const profileClause=assignedIds===null?"":" AND id IN ("+assignedIds.map(()=>"?").join(",")+")";
  const rows=assignedIds!==null&&!assignedIds.length?{results:[] as {diagnoses:string;[key:string]:unknown}[]}:await db.prepare(`SELECT id,name,age,diagnoses,overview,communication,strengths,needs,routines,safety,avatar_version AS avatarVersion,CASE WHEN ?=1 OR medications_audience='Team' THEN medications END AS medications,CASE WHEN ?=1 OR medical_care_audience='Team' THEN medical_care END AS medicalCare,${a.private?"medications_audience AS medicationsAudience,medical_care_audience AS medicalCareAudience,private_notes AS privateNotes,":""}supports,goals,journey,updated_at AS updatedAt,updated_by AS updatedBy FROM patient_profiles WHERE space=?${profileClause} ORDER BY name COLLATE NOCASE`).bind(a.private?1:0,a.private?1:0,space,...(assignedIds||[])).all<{diagnoses:string;[key:string]:unknown}>();
  const maxProfiles=a.maxProfiles||100;
  const profiles=rows.results.map(row=>{let diagnoses:unknown=[];try{diagnoses=JSON.parse(row.diagnoses)}catch{};return {...row,diagnoses:Array.isArray(diagnoses)?diagnoses.filter(x=>developmentalConditionIds.includes(x as typeof developmentalConditionIds[number])):[]}});
  const profileParams=assignedIds===null?[]:assignedIds;
  const updateAssignmentClause=assignedIds===null?"":assignedIds.length?" AND profile IN ("+assignedIds.map(()=>"?").join(",")+")":" AND 1=0";
  const updates=await db.prepare(`SELECT id,profile,author,kind,area,body,created FROM patient_updates WHERE space=? ${a.scope==="All"?"":"AND area=?"}${updateAssignmentClause} ORDER BY created DESC LIMIT 200`).bind(...(a.scope==="All"?[space]:[space,a.scope]),...profileParams).all();
  await db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),space,u.email,"Read patient profiles",Date.now()).run();
  return profileJson({profiles,updates:updates.results,access:{...a,profileCount:rows.results.length,maxProfiles}});
 }catch{return profileJson({error:"Patient profiles unavailable. Please retry."},503)}
}
export async function POST(req:Request){
 const u=await profileIdentity();if(!u)return profileJson({error:"Sign in required."},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return profileJson({error:"Invalid origin."},403);
 let raw="";try{raw=await req.text()}catch{return profileJson({error:"Invalid request."},400)}
 if(raw.length>22000)return profileJson({error:"Profile is too long."},413);
 let parsed;try{parsed=input.safeParse(JSON.parse(raw))}catch{return profileJson({error:"Invalid request."},400)}
 if(!parsed.success)return profileJson({error:"Check the profile fields and try again."},400);
 const d=parsed.data;
 try{
  const a=await access(d.space,u);if(!a)return profileJson({error:"Workspace access denied."},403);
  const db=rawDb(),now=Date.now();
  if(d.action==="update"){
   const kinds=Array.isArray(d.kind)?d.kind:[d.kind],areas=Array.isArray(d.area)?d.area:[d.area];
   if(!canWriteRecords(a.role)||areas.some(area=>a.scope!=="All"&&a.scope!==area))return profileJson({error:"You cannot add an update in one or more selected areas."},403);
   const found=await db.prepare("SELECT 1 FROM patient_profiles WHERE id=? AND space=?").bind(d.id,d.space).first();if(!found)return profileJson({error:"Patient profile not found."},404);
   if(!a.owner){const hasGrants=!!await db.prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(d.space,u.email).first();if(hasGrants){const assigned=await db.prepare("SELECT 1 FROM care_profile_access x WHERE x.space=? AND x.profile=? AND lower(x.email)=lower(?) AND x.scope=? AND x.revoked_at IS NULL AND EXISTS(SELECT 1 FROM institution_authorizations z WHERE z.space=x.space AND z.profile=x.profile AND lower(z.recipient_email)=lower(x.email) AND z.scope=x.scope AND z.status='Active' AND z.expires_at>?)").bind(d.space,d.id,u.email,areas[0],Date.now()).first();if(!assigned||areas.some(area=>area!==areas[0]))return profileJson({error:"This person or area does not have a current assignment and authorization."},403);}}
   await db.batch([...areas.map(area=>db.prepare("INSERT INTO patient_updates (id,profile,space,author,kind,area,body,created) VALUES (?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),d.id,d.space,u.email,kinds.join(" / "),area,d.body,now)),db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),d.space,u.email,"Added patient update ("+areas.join(", ")+")",now)]);
   return profileJson({saved:true});
  }
  if(!a.canEdit)return profileJson({error:"Only the owner or an invited parent with full access can change this patient profile."},403);
  const p=d.profile,values=[p.name,p.age,JSON.stringify(p.diagnoses),p.overview,p.communication,p.strengths,p.needs,p.routines,p.safety,p.medications,p.medicalCare,p.medicationsAudience,p.medicalCareAudience,p.supports,p.goals,p.journey,p.privateNotes,now,u.email];
  if(d.action==="create"){
   const count=await db.prepare("SELECT COUNT(*) AS total FROM patient_profiles WHERE space=?").bind(d.space).first<{total:number}>();
   if((count?.total||0)>=a.maxProfiles)return profileJson({error:a.maxProfiles===10?"This family workspace can hold up to 10 patient profiles.":"This workspace can hold up to 100 patient profiles."},409);
   const id=crypto.randomUUID();await db.batch([db.prepare("INSERT INTO patient_profiles (id,space,name,age,diagnoses,overview,communication,strengths,needs,routines,safety,medications,medical_care,medications_audience,medical_care_audience,supports,goals,journey,private_notes,updated_at,updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,d.space,...values),db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),d.space,u.email,"Created patient profile",now)]);return profileJson({saved:true,id},201);
  }
  const found=await db.prepare("SELECT 1 FROM patient_profiles WHERE id=? AND space=?").bind(d.id,d.space).first();if(!found)return profileJson({error:"Patient profile not found."},404);
  await db.batch([db.prepare("UPDATE patient_profiles SET name=?,age=?,diagnoses=?,overview=?,communication=?,strengths=?,needs=?,routines=?,safety=?,medications=?,medical_care=?,medications_audience=?,medical_care_audience=?,supports=?,goals=?,journey=?,private_notes=?,updated_at=?,updated_by=? WHERE id=? AND space=?").bind(...values,d.id,d.space),db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),d.space,u.email,"Updated patient profile",now)]);
  return profileJson({saved:true});
 }catch{return profileJson({error:"Profile was not saved. Keep your draft and try again."},503)}
}

export async function DELETE(req:Request){
 const u=await profileIdentity();if(!u)return profileJson({error:"Sign in required."},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return profileJson({error:"Invalid origin."},403);
 const parsed=deletion.safeParse(await req.json().catch(()=>null));
 if(!parsed.success)return profileJson({error:"Choose a patient profile to delete."},400);
 const {space,id}=parsed.data;
 try{
  const a=await access(space,u);if(!a)return profileJson({error:"Workspace access denied."},403);
  if(!a.owner)return profileJson({error:"Only the workspace owner can permanently delete a patient profile."},403);
  const db=rawDb(),profile=await db.prepare("SELECT avatar_version FROM patient_profiles WHERE id=? AND space=?").bind(id,space).first<{avatar_version:number}>();
  if(!profile)return profileJson({error:"Patient profile not found."},404);
  if(profile.avatar_version){
   if(!env.BUCKET)return profileJson({error:"Photo storage is unavailable, so the profile was not deleted."},503);
   await env.BUCKET.delete("patient/"+space+"/"+id);
  }
  const now=Date.now();
  await db.batch([
   db.prepare("DELETE FROM care_profile_access WHERE profile=? AND space=?").bind(id,space),
   db.prepare("DELETE FROM patient_updates WHERE profile=? AND space=?").bind(id,space),
   db.prepare("DELETE FROM patient_profiles WHERE id=? AND space=?").bind(id,space),
   db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),space,u.email,"Deleted patient profile",now),
  ]);
  return profileJson({deleted:true});
 }catch{return profileJson({error:"The profile was not deleted. Please retry."},503)}
}
