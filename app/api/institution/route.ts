import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { allowedScope } from "@/lib/care-policy";

const uuid=z.string().uuid();
const context=z.enum(["school","healthcare","ddd","family"]);
const spaceOnly=z.object({space:uuid});
const input=z.discriminatedUnion("action",[
 z.object({action:z.literal("settings"),space:uuid,context,agreementStatus:z.enum(["Not reviewed","Under review","Approved by customer","Not approved"]),retentionReviewAt:z.number().int().positive().nullable()}),
 z.object({action:z.literal("grant-person"),space:uuid,profile:uuid,email:z.string().email().max(254),scope:z.enum(["Home","School","Therapy"])}),
 z.object({action:z.literal("revoke-person"),space:uuid,profile:uuid,email:z.string().email().max(254)}),
 z.object({action:z.literal("record-authorization"),space:uuid,profile:uuid,authorizerName:z.string().trim().min(2).max(100),authorizerEmail:z.string().email().max(254),authorityType:z.enum(["Self advocate","Parent or guardian","School representative","Healthcare representative","Agency representative","Other authorized representative"]),recipientEmail:z.string().email().max(254),scope:z.enum(["Home","School","Therapy"]),purpose:z.string().trim().min(10).max(300),expiresAt:z.number().int().positive(),acknowledged:z.literal(true)}),
 z.object({action:z.literal("withdraw-authorization"),space:uuid,id:uuid}),
]);
const json=(data:unknown,status=200)=>profileJson(data,status);
async function managesOrganization(space:string,user:{id:string;email:string}){
 return rawDb().prepare("SELECT s.id FROM care_spaces s WHERE s.id=? AND s.type='Organization' AND (s.owner=? OR EXISTS(SELECT 1 FROM care_members m WHERE m.space=s.id AND lower(m.email)=lower(?) AND m.active=1 AND m.role='Organization administrator' AND m.scope='All'))").bind(space,user.id,user.email).first<{id:string}>();
}

export async function GET(req:Request){
 const user=await profileIdentity();if(!user)return json({error:"Sign in required."},401);
 const space=new URL(req.url).searchParams.get("space");if(!uuid.safeParse(space).success)return json({error:"Choose an organization workspace."},400);
 try{
  if(!await managesOrganization(space!,user))return json({error:"Only the owner or delegated Organization administrator can manage institutional setup."},403);
  const db=rawDb();
  const [profiles,members,access,authorizations,settings]=await Promise.all([
   db.prepare("SELECT id,name FROM patient_profiles WHERE space=? ORDER BY name COLLATE NOCASE").bind(space).all(),
   db.prepare("SELECT id,email,role,scope,specialty,active FROM care_members WHERE space=? ORDER BY email").bind(space).all(),
   db.prepare("SELECT a.id,a.profile,a.email,a.scope,a.granted_by AS grantedBy,a.created,a.revoked_at AS revokedAt,CASE WHEN EXISTS(SELECT 1 FROM institution_authorizations z WHERE z.space=a.space AND z.profile=a.profile AND lower(z.recipient_email)=lower(a.email) AND z.scope=a.scope AND z.status='Active' AND z.expires_at>?) THEN 1 ELSE 0 END AS authorizationCurrent FROM care_profile_access a WHERE a.space=? ORDER BY a.profile,a.email").bind(Date.now(),space).all(),
   db.prepare("SELECT id,profile,authorizer_name AS authorizerName,authorizer_email AS authorizerEmail,authority_type AS authorityType,recipient_email AS recipientEmail,scope,purpose,expires_at AS expiresAt,status,recorded_by AS recordedBy,created,withdrawn_at AS withdrawnAt FROM institution_authorizations WHERE space=? ORDER BY created DESC LIMIT 300").bind(space).all(),
   db.prepare("SELECT context,agreement_status AS agreementStatus,retention_review_at AS retentionReviewAt,updated_by AS updatedBy,updated_at AS updatedAt FROM institution_settings WHERE space=?").bind(space).first(),
  ]);
  return json({profiles:profiles.results,members:members.results,access:access.results,authorizations:authorizations.results,settings});
 }catch{return json({error:"Institution setup could not be loaded."},503)}
}

export async function POST(req:Request){
 const user=await profileIdentity();if(!user)return json({error:"Sign in required."},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return json({error:"Invalid origin."},403);
 let parsed;try{parsed=input.safeParse(await req.json())}catch{return json({error:"Invalid request."},400)}
 if(!parsed.success)return json({error:"Check the organization setup fields."},400);
 const d=parsed.data;
 try{
  if(!await managesOrganization(d.space,user))return json({error:"Only the owner or delegated Organization administrator can manage institutional setup."},403);
  const db=rawDb(),now=Date.now();
  if(d.action==="settings"){
   await db.batch([
    db.prepare("INSERT INTO institution_settings(space,context,agreement_status,retention_review_at,updated_by,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(space) DO UPDATE SET context=excluded.context,agreement_status=excluded.agreement_status,retention_review_at=excluded.retention_review_at,updated_by=excluded.updated_by,updated_at=excluded.updated_at").bind(d.space,d.context,d.agreementStatus,d.retentionReviewAt,user.email,now),
    db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),d.space,user.email,"Updated institutional setup tracking",now),
   ]);
   return json({saved:true});
  }
  if(d.action==="record-authorization"){
   const [profile,member]=await Promise.all([
    db.prepare("SELECT 1 FROM patient_profiles WHERE id=? AND space=?").bind(d.profile,d.space).first(),
    db.prepare("SELECT role,scope,active FROM care_members WHERE space=? AND lower(email)=lower(?)").bind(d.space,d.recipientEmail).first<{role:string;scope:string;active:number}>(),
   ]);
   if(!profile||!member?.active||!allowedScope(member.role,member.scope)||(member.scope!=="All"&&member.scope!==d.scope))return json({error:"Choose a person and an active recipient with a matching allowed area."},400);
   if(d.expiresAt<=now)return json({error:"Authorization expiry must be in the future."},400);
   const id=crypto.randomUUID();
   await db.batch([
    db.prepare("INSERT INTO institution_authorizations(id,space,profile,authorizer_name,authorizer_email,authority_type,recipient_email,scope,purpose,expires_at,status,recorded_by,created) VALUES(?,?,?,?,?,?,?,?,?,?,'Active',?,?)").bind(id,d.space,d.profile,d.authorizerName,d.authorizerEmail.toLowerCase(),d.authorityType,d.recipientEmail.toLowerCase(),d.scope,d.purpose,d.expiresAt,user.email,now),
    db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),d.space,user.email,"Recorded authorization for "+d.recipientEmail.toLowerCase()+" and one person",now),
   ]);
   return json({saved:true,id});
  }
  if(d.action==="withdraw-authorization"){
   const record=await db.prepare("SELECT profile,recipient_email AS recipientEmail,scope FROM institution_authorizations WHERE id=? AND space=? AND status='Active'").bind(d.id,d.space).first<{profile:string;recipientEmail:string;scope:string}>();
   if(!record)return json({error:"This authorization is no longer active."},404);
   await db.batch([
    db.prepare("UPDATE institution_authorizations SET status='Withdrawn',withdrawn_at=? WHERE id=? AND space=? AND status='Active'").bind(now,d.id,d.space),
    db.prepare("UPDATE care_profile_access SET revoked_at=? WHERE space=? AND profile=? AND lower(email)=lower(?) AND scope=? AND revoked_at IS NULL").bind(now,d.space,record.profile,record.recipientEmail,record.scope),
    db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),d.space,user.email,"Withdrew authorization and related person access",now),
   ]);
   return json({saved:true,withdrawn:true});
  }
  const member=await db.prepare("SELECT role,scope,active FROM care_members WHERE space=? AND lower(email)=lower(?)").bind(d.space,d.email).first<{role:string;scope:string;active:number}>();
  const profile=await db.prepare("SELECT id FROM patient_profiles WHERE id=? AND space=?").bind(d.profile,d.space).first();
  if(!member||!member.active||!profile)return json({error:"Choose an active workspace member and a person in this organization."},400);
  if(d.action==="grant-person"){
   if(!allowedScope(member.role,member.scope)||(member.scope!=="All"&&member.scope!==d.scope))return json({error:"Person-level access must match the member's existing role and workspace area."},400);
   const authorized=await db.prepare("SELECT 1 FROM institution_authorizations WHERE space=? AND profile=? AND lower(recipient_email)=lower(?) AND scope=? AND status='Active' AND expires_at>? LIMIT 1").bind(d.space,d.profile,d.email,d.scope,now).first();
   if(!authorized)return json({error:"Record and confirm a current authorization for this person, staff member, area, and purpose before assigning access."},409);
   await db.batch([
    db.prepare("INSERT INTO care_profile_access(id,space,profile,email,scope,granted_by,created,revoked_at) VALUES(?,?,?,?,?,?,?,NULL) ON CONFLICT(space,profile,email) DO UPDATE SET scope=excluded.scope,granted_by=excluded.granted_by,created=excluded.created,revoked_at=NULL").bind(crypto.randomUUID(),d.space,d.profile,d.email.toLowerCase(),d.scope,user.email,now),
    db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),d.space,user.email,"Assigned person-level access to "+d.email.toLowerCase(),now),
   ]);
   return json({saved:true});
  }
  await db.batch([
   db.prepare("UPDATE care_profile_access SET revoked_at=? WHERE space=? AND profile=? AND lower(email)=lower(?) AND revoked_at IS NULL").bind(now,d.space,d.profile,d.email),
   db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),d.space,user.email,"Revoked person-level access from "+d.email.toLowerCase(),now),
  ]);
  return json({saved:true});
 }catch{return json({error:"The institutional change was not saved. Retry after checking the current access list."},503)}
}
