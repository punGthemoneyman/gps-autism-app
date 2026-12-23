import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson as json } from "@/lib/profile-access";
import { accountRoles, teamRoles, specialties, allowedScope, validGrantSql } from "@/lib/care-policy";
import { sendInvitationEmail } from "@/lib/invitation-email";
const uuid=z.string().uuid();
const input=z.discriminatedUnion("action",[
 z.object({action:z.literal("preference"),role:z.enum(accountRoles),specialty:z.enum(specialties)}),
 z.object({action:z.literal("invite"),space:uuid,email:z.string().trim().email().max(254),role:z.enum(teamRoles),scope:z.enum(["Home","School","Therapy","All"]),specialty:z.enum(specialties),acknowledged:z.literal(true)}),
 z.object({action:z.literal("accept"),id:uuid}),
 z.object({action:z.literal("decline"),id:uuid}),
 z.object({action:z.literal("cancel"),id:uuid,space:uuid})
]);
export async function GET(req:Request){
 const u=await profileIdentity();if(!u)return json({error:"Sign in to see your team."},401);
 try{
  const db=rawDb(),url=new URL(req.url),space=url.searchParams.get("space"),invite=url.searchParams.get("invite");
  if(space){
   const canManage=await db.prepare("SELECT 1 FROM care_spaces s WHERE s.id=? AND (s.owner=? OR (s.type='Organization' AND EXISTS(SELECT 1 FROM care_members m WHERE m.space=s.id AND lower(m.email)=lower(?) AND m.active=1 AND m.role='Organization administrator' AND m.scope='All')))").bind(space,u.id,u.email).first();
   if(!canManage)return json({error:"Only the owner or delegated Organization administrator can view invitations."},403);
   const rows=await db.prepare("SELECT id,email,role,scope,specialty,created,expires,accepted_at,revoked_at FROM care_invitations WHERE space=? ORDER BY created DESC LIMIT 100").bind(space).all();
   return json({invitations:rows.results});
  }
  if(invite){
   const row=await db.prepare("SELECT i.id,i.role,i.scope,i.specialty,i.invited_by,i.expires,s.name FROM care_invitations i JOIN care_spaces s ON s.id=i.space WHERE i.id=? AND i.email=? AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires>?").bind(invite,u.email,Date.now()).first();
   return row?json({invitation:row,email:u.email}):json({error:"Invitation unavailable. Sign in with the invited email, or ask the owner for a new invitation.",email:u.email},404);
  }
  const preference=await db.prepare("SELECT role,specialty FROM team_preferences WHERE user_id=?").bind(u.id).first();
  const spacesResult=await db.prepare(`SELECT s.id,s.name,s.type,CASE WHEN s.owner=? THEN 'Owner' ELSE m.role END AS role,CASE WHEN s.owner=? THEN 'All' ELSE m.scope END AS scope,COALESCE(m.specialty,'General support') AS specialty,
   (SELECT COUNT(*) FROM patient_profiles p WHERE p.space=s.id) AS profile_count,
   (SELECT json_group_array(p.name) FROM patient_profiles p WHERE p.space=s.id) AS profile_names,
   (SELECT COUNT(*) FROM care_entries e WHERE e.space=s.id AND (s.owner=? OR m.scope='All' OR e.area=m.scope)) AS records,
   (SELECT COUNT(*) FROM care_entries e WHERE e.space=s.id AND (s.owner=? OR m.scope='All' OR e.area=m.scope) AND e.kind='Goal' AND e.progress<100) AS goals,
   (SELECT COUNT(*) FROM care_entries e WHERE e.space=s.id AND (s.owner=? OR m.scope='All' OR e.area=m.scope) AND e.assignee=?) AS assigned
   FROM care_spaces s LEFT JOIN care_members m ON m.space=s.id AND m.email=? AND m.active=1 AND ${validGrantSql("m")}
   WHERE s.owner=? OR m.id IS NOT NULL ORDER BY s.created DESC`).bind(u.id,u.id,u.id,u.id,u.id,u.email,u.email,u.id).all<{id:string;name:string;type:string;role:string;scope:string;specialty:string;profile_count:number;profile_names:string|null;records:number;goals:number;assigned:number}>();
  const spaces=await Promise.all(spacesResult.results.map(async(row:{id:string;name:string;type:string;role:string;scope:string;specialty:string;profile_count:number;profile_names:string|null;records:number;goals:number;assigned:number})=>{
   if(row.role==="Owner")return row;
   const hasGrant=row.type==="Organization"||!!await db.prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(row.id,u.email).first();
   if(!hasGrant)return row;
   const assigned=(await db.prepare("SELECT x.profile FROM care_profile_access x WHERE x.space=? AND lower(x.email)=lower(?) AND x.scope=? AND x.revoked_at IS NULL AND EXISTS(SELECT 1 FROM institution_authorizations z WHERE z.space=x.space AND z.profile=x.profile AND lower(z.recipient_email)=lower(x.email) AND z.scope=x.scope AND z.status='Active' AND z.expires_at>?)").bind(row.id,u.email,row.scope,Date.now()).all<{profile:string}>()).results.map(x=>x.profile);
   if(!assigned.length)return {...row,profile_count:0,profile_names:"[]",records:0,goals:0,assigned:0};
   const marks=assigned.map(()=>"?").join(","),profiles=await db.prepare(`SELECT name FROM patient_profiles WHERE space=? AND id IN (${marks}) ORDER BY name COLLATE NOCASE`).bind(row.id,...assigned).all<{name:string}>();
   const counts=await db.prepare(`SELECT COUNT(*) AS records,SUM(CASE WHEN kind='Goal' AND progress<100 THEN 1 ELSE 0 END) AS goals,SUM(CASE WHEN assignee=? THEN 1 ELSE 0 END) AS assigned FROM care_entries WHERE space=? AND profile_id IN (${marks}) AND area=?`).bind(u.email,row.id,...assigned,row.scope).first<{records:number;goals:number|null;assigned:number|null}>();
   return {...row,profile_count:assigned.length,profile_names:JSON.stringify(profiles.results.map(x=>x.name)),records:counts?.records||0,goals:counts?.goals||0,assigned:counts?.assigned||0};
  }));
  const invitations=await db.prepare("SELECT i.id,i.role,i.scope,i.specialty,i.invited_by,i.expires,s.name FROM care_invitations i JOIN care_spaces s ON s.id=i.space WHERE i.email=? AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires>? ORDER BY i.created DESC").bind(u.email,Date.now()).all();
  return json({email:u.email,preference,spaces,invitations:invitations.results});
 }catch{return json({error:"Your team could not be loaded. Please retry."},503);}
}
export async function POST(req:Request){
 const u=await profileIdentity();if(!u)return json({error:"Sign in required."},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return json({error:"Invalid origin."},403);
 const parsed=input.safeParse(await req.json().catch(()=>null));if(!parsed.success)return json({error:"Please check the invitation details."},400);
 const d=parsed.data,db=rawDb(),now=Date.now();
 try{
  if(d.action==="preference"){
   await db.prepare("INSERT INTO team_preferences (user_id,role,specialty,updated) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET role=excluded.role,specialty=excluded.specialty,updated=excluded.updated").bind(u.id,d.role,d.specialty,now).run();
   return json({saved:true});
  }
  if(d.action==="accept"||d.action==="decline"){
   const pending="id=? AND email=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires>?";
   const i=await db.prepare(`SELECT * FROM care_invitations WHERE ${pending}`).bind(d.id,u.email,now).first<{space:string;role:string;scope:string}>();
   if(!i||!allowedScope(i.role,i.scope))return json({error:"Invitation unavailable. It may be expired, used, canceled, or addressed to a different email."},409);
   if(d.action==="decline"){
    await db.prepare(`UPDATE care_invitations SET revoked_at=? WHERE ${pending}`).bind(now,d.id,u.email,now).run();return json({saved:true});
   }
   // D1 batches are atomic: the first statement claims an unused invitation;
   // membership and audit rows can only be written by that unique claim.
   const claim=crypto.randomUUID();
   const result=await db.batch([
    db.prepare(`UPDATE care_invitations SET accepted_at=?,accepted_by=? WHERE ${pending}`).bind(now,claim,d.id,u.email,now),
    db.prepare("INSERT INTO care_members (id,space,email,role,scope,active,specialty) SELECT ?,space,email,role,scope,1,specialty FROM care_invitations WHERE id=? AND accepted_by=? ON CONFLICT(space,email) DO UPDATE SET role=excluded.role,scope=excluded.scope,active=1,specialty=excluded.specialty").bind(crypto.randomUUID(),d.id,claim),
    db.prepare("INSERT INTO care_audit (id,space,actor,action,created) SELECT ?,space,?,'Accepted team invitation',? FROM care_invitations WHERE id=? AND accepted_by=?").bind(crypto.randomUUID(),u.email,now,d.id,claim),
    db.prepare("INSERT INTO team_preferences (user_id,role,specialty,updated) SELECT ?,role,specialty,? FROM care_invitations WHERE id=? AND accepted_by=? ON CONFLICT(user_id) DO NOTHING").bind(u.id,now,d.id,claim),
    db.prepare("UPDATE care_invitations SET accepted_by=? WHERE id=? AND accepted_by=?").bind(u.id,d.id,claim)
   ]);
   if(!result[0].meta.changes)return json({error:"This invitation is no longer available."},409);
   return json({saved:true,space:i.space});
  }
  const workspace=await db.prepare("SELECT type,owner FROM care_spaces WHERE id=?").bind(d.space).first<{type:string;owner:string}>();
  const isOwner=workspace?.owner===u.id;
  const isOrgAdmin=workspace?.type==="Organization"&&!!await db.prepare("SELECT 1 FROM care_members WHERE space=? AND lower(email)=lower(?) AND active=1 AND role='Organization administrator' AND scope='All'").bind(d.space,u.email).first();
  if(!isOwner&&!isOrgAdmin)return json({error:"Only the owner or delegated Organization administrator can manage invitations."},403);
  if(d.action==="invite"&&d.role==="Organization administrator"&&(!isOwner||workspace?.type!=="Organization"))return json({error:"Only the owner can delegate Organization administrator access in an Organization workspace."},403);
  if(d.action==="cancel"){
   const pendingRole=await db.prepare("SELECT role FROM care_invitations WHERE id=? AND space=?").bind(d.id,d.space).first<{role:string}>();
   if(pendingRole?.role==="Organization administrator"&&!isOwner)return json({error:"Only the workspace owner can cancel a delegated administrator invitation."},403);
   await db.batch([
    db.prepare("UPDATE care_invitations SET revoked_at=? WHERE id=? AND space=? AND accepted_at IS NULL").bind(now,d.id,d.space),
    db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),d.space,u.email,"Canceled invitation "+d.id,now)
   ]);return json({saved:true});
  }
  if(d.role==="Organization administrator"&&workspace?.type!=="Organization")return json({error:"Organization administrators can only be invited to an Organization workspace."},400);
  const email=d.email.toLowerCase();
  if(email===u.email)return json({error:"You already own this workspace. Invite a different email."},400);
  if(!allowedScope(d.role,d.scope))return json({error:"That area is not available for this role."},400);
  if(await db.prepare("SELECT 1 FROM care_members WHERE space=? AND email=? AND active=1").bind(d.space,email).first())return json({error:"This person already has access. Revoke their current access before inviting them with a different role."},409);
  const id=crypto.randomUUID(),expires=now+7*86400000;
  await db.batch([
   db.prepare("UPDATE care_invitations SET revoked_at=? WHERE space=? AND email=? AND accepted_at IS NULL AND revoked_at IS NULL").bind(now,d.space,email),
   db.prepare("INSERT INTO care_invitations (id,space,email,role,scope,specialty,invited_by,created,expires) VALUES (?,?,?,?,?,?,?,?,?)").bind(id,d.space,email,d.role,d.scope,d.specialty,u.email,now,expires),
   db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),d.space,u.email,"Invited "+email+" as "+d.role+" / "+d.scope,now)
  ]);
  const path="/join?invite="+id;
  const emailSent=await sendInvitationEmail({to:email,link:new URL(path,req.url).toString(),expires});
  return json({id,path,expires,emailSent},201);
 }catch{return json({error:"Not saved. Keep your details and try again."},503);}
}
