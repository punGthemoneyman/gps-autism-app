import { profileIdentity } from "@/lib/profile-access";
import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { allowedScope, canWriteRecords, teamRoles, validGrantSql } from "@/lib/care-policy";
const title=z.string().trim().min(1).max(160), uuid=z.string().uuid();
const area=z.enum(["Home","School","Therapy"]);

const input=z.discriminatedUnion("action",[
 z.object({action:z.literal("create"),name:title,type:z.enum(["Family","School","Therapy","Organization"])}),
 z.object({action:z.literal("record"),space:uuid,profile:uuid.nullable().optional(),kind:z.enum(["Goal","Session","Assessment","Follow-up","School update","Therapy update"]),area,title,body:z.string().trim().max(4000),progress:z.number().int().min(0).max(100),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),
 z.object({action:z.literal("progress"),space:uuid,id:uuid,progress:z.number().int().min(0).max(100)}),
 z.object({action:z.literal("complete"),space:uuid,id:uuid}),
 z.object({action:z.literal("assign"),space:uuid,id:uuid,email:z.string().email().max(254)}),
 z.object({action:z.literal("review"),space:uuid,id:uuid}),
 z.object({action:z.literal("correct"),space:uuid,id:uuid,title,body:z.string().trim().max(4000)}),
 z.object({action:z.literal("delete-record"),space:uuid,id:uuid,acknowledged:z.literal(true)}),
 z.object({action:z.literal("transfer-owner"),space:uuid,id:uuid,acknowledged:z.literal(true)}),
 z.object({action:z.literal("grant"),space:uuid,email:z.string().email().max(254),role:z.enum(teamRoles),scope:z.enum(["Home","School","Therapy","All"])}),
 z.object({action:z.literal("revoke"),space:uuid,id:uuid}),
 z.object({action:z.literal("remove-member"),space:uuid,id:uuid})
]);
async function identity(){return profileIdentity();}
async function access(space:string,u:{id:string,email:string}) {
 const db=rawDb(), s=await db.prepare("SELECT * FROM care_spaces WHERE id=?").bind(space).first();
 if(!s)return null;
 if(s.owner===u.id)return {owner:true,manager:true,role:"Owner",scope:"All",type:String(s.type)};
 const m=await db.prepare(`SELECT role,scope,specialty FROM care_members WHERE space=? AND email=? AND active=1 AND ${validGrantSql()}`).bind(space,u.email).first();
 return m&&allowedScope(String(m.role),String(m.scope))?{owner:false,manager:s.type==="Organization"&&m.role==="Organization administrator",role:String(m.role),scope:String(m.scope),specialty:String(m.specialty),type:String(s.type)}:null;
}
async function assignedPerson(space:string,profile:string|null|undefined,email:string,area:string){
 if(!profile)return false;
 return !!await rawDb().prepare("SELECT 1 FROM care_profile_access x WHERE x.space=? AND x.profile=? AND lower(x.email)=lower(?) AND x.scope=? AND x.revoked_at IS NULL AND EXISTS(SELECT 1 FROM institution_authorizations z WHERE z.space=x.space AND z.profile=x.profile AND lower(z.recipient_email)=lower(x.email) AND z.scope=x.scope AND z.status='Active' AND z.expires_at>?)").bind(space,profile,email,area,Date.now()).first();
}
async function hasScopedAssignments(space:string,email:string){return !!await rawDb().prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(space,email).first();}
const json=(d:unknown,status=200)=>Response.json(d,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(req:Request){
 const u=await identity();if(!u)return json({error:"Sign in required"},401);
 try{
 const db=rawDb(), id=new URL(req.url).searchParams.get("space");
 if(!id){const result=await db.prepare(`SELECT DISTINCT s.*, (SELECT COUNT(*) FROM patient_profiles p WHERE p.space=s.id) AS profile_count, (SELECT COUNT(*) FROM care_entries e WHERE e.space=s.id AND (s.owner=? OR m.scope='All' OR e.area=m.scope)) AS visible_records FROM care_spaces s LEFT JOIN care_members m ON m.space=s.id AND m.email=? AND m.active=1 AND ${validGrantSql("m")} WHERE s.owner=? OR m.id IS NOT NULL ORDER BY s.created DESC`).bind(u.id,u.email,u.id).all();return json({spaces:result.results});}
 const a=await access(id,u);if(!a)return json({error:"Workspace access denied"},403);
 const scopedMember=!a.owner&&(a.type==="Organization"||await hasScopedAssignments(id,u.email));
 const scopedProfiles=scopedMember?(await db.prepare("SELECT x.profile FROM care_profile_access x WHERE x.space=? AND lower(x.email)=lower(?) AND x.scope=? AND x.revoked_at IS NULL AND EXISTS(SELECT 1 FROM institution_authorizations z WHERE z.space=x.space AND z.profile=x.profile AND lower(z.recipient_email)=lower(x.email) AND z.scope=x.scope AND z.status='Active' AND z.expires_at>?)").bind(id,u.email,a.scope,Date.now()).all<{profile:string}>()).results.map(x=>x.profile):null;
 const records=scopedProfiles!==null?(scopedProfiles.length?await db.prepare(`SELECT * FROM care_entries WHERE space=? AND profile_id IN (${scopedProfiles.map(()=>"?").join(",")}) AND area=? ORDER BY created DESC`).bind(id,...scopedProfiles,a.scope).all():{results:[]}):a.scope==="All"?await db.prepare("SELECT * FROM care_entries WHERE space=? ORDER BY created DESC").bind(id).all():await db.prepare("SELECT * FROM care_entries WHERE space=? AND area=? ORDER BY created DESC").bind(id,a.scope).all();
 const members=(a.owner||a.manager)?(await db.prepare("SELECT id,email,role,scope,active,specialty FROM care_members WHERE space=?").bind(id).all()).results:[];
 const profiles=scopedProfiles!==null
  ?(scopedProfiles.length?await db.prepare(`SELECT id,name FROM patient_profiles WHERE space=? AND id IN (${scopedProfiles.map(()=>"?").join(",")}) ORDER BY name COLLATE NOCASE`).bind(id,...scopedProfiles).all():{results:[]})
  :await db.prepare("SELECT id,name FROM patient_profiles WHERE space=? ORDER BY name COLLATE NOCASE").bind(id).all();
 const profileAccess=(a.owner||a.manager)&&a.type==="Organization"?(await db.prepare("SELECT profile,email,scope FROM care_profile_access WHERE space=? AND revoked_at IS NULL").bind(id).all()).results:[];
 const people=(await db.prepare(`SELECT t.email,t.role,t.scope,COALESCE(p.name,'') AS name,COALESCE(p.connection,'') AS connection,
   COALESCE(p.bio,'') AS bio,COALESCE(p.avatar_version,0) AS avatarVersion,t.specialty
   FROM (SELECT COALESCE(owner_email,(SELECT actor FROM care_audit WHERE space=care_spaces.id AND action='Created workspace' ORDER BY created LIMIT 1)) AS email,'Owner' AS role,'All' AS scope,'General support' AS specialty FROM care_spaces WHERE id=?) t
   LEFT JOIN person_profiles p ON p.email=t.email
   UNION ALL
   SELECT m.email,m.role,m.scope,COALESCE(p.name,''),COALESCE(p.connection,''),COALESCE(p.bio,''),COALESCE(p.avatar_version,0),COALESCE(m.specialty,'General support')
   FROM care_members m LEFT JOIN person_profiles p ON p.email=m.email WHERE m.space=? AND m.active=1 AND ${validGrantSql("m")}`).bind(id,id).all()).results;
 await db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),id,u.email,"Read workspace ("+a.scope+")",Date.now()).run();
 const events=(a.owner||a.manager)?(await db.prepare("SELECT * FROM care_audit WHERE space=? ORDER BY created DESC LIMIT 100").bind(id).all()).results:[];
 return json({records:records.results,members,profiles:profiles.results,profileAccess,people,events,access:a,selfEmail:u.email});
 }catch{return json({error:"Workspace unavailable. Retry without closing your draft."},503);}
}
export async function POST(req:Request){
 const u=await identity();if(!u)return json({error:"Sign in required"},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return json({error:"Invalid origin"},403);
 const parsed=input.safeParse(await req.json().catch(()=>null));if(!parsed.success)return json({error:"Please check all fields."},400);
 const d=parsed.data,db=rawDb(),now=Date.now();
 try{
 if(d.action==="create"){const id=crypto.randomUUID();await db.batch([db.prepare("INSERT INTO care_spaces (id,owner,owner_email,name,type,created) VALUES (?,?,?,?,?,?)").bind(id,u.id,u.email,d.name,d.type,now),db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),id,u.email,"Created workspace",now)]);return json({id},201);}
 const a=await access(d.space,u);if(!a)return json({error:"Workspace access denied"},403);
 const scopedMember=!a.owner&&(a.type==="Organization"||await hasScopedAssignments(d.space,u.email));
 if(d.action==="transfer-owner"){
  if(!a.owner)return json({error:"Only the current owner can transfer this workspace."},403);
  const recipient=await db.prepare(`SELECT m.email,i.accepted_by AS user_id FROM care_members m
    JOIN care_invitations i ON i.space=m.space AND i.email=m.email AND i.accepted_at IS NOT NULL AND i.revoked_at IS NULL
    WHERE m.id=? AND m.space=? AND m.active=1 AND m.role='Parent / guardian' AND m.scope='All'
    ORDER BY i.accepted_at DESC LIMIT 1`).bind(d.id,d.space).first<{email:string;user_id:string}>();
  if(!recipient?.user_id||recipient.user_id===u.id)return json({error:"The invited parent must accept with their own account before ownership can be transferred."},409);
  await db.batch([
   db.prepare("UPDATE care_spaces SET owner=?,owner_email=? WHERE id=? AND owner=?").bind(recipient.user_id,recipient.email,d.space,u.id),
   db.prepare("UPDATE care_members SET active=0 WHERE id=? AND space=?").bind(d.id,d.space),
   db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),d.space,u.email,"Transferred workspace ownership to "+recipient.email,now)
  ]);
  return json({saved:true,transferred:true});
 }
 if((["grant","revoke","remove-member","assign","review"] as string[]).includes(d.action)&&!a.manager)return json({error:"Only the owner or Organization administrator can manage access and review."},403);
 if(d.action==="remove-member"&&!a.owner)return json({error:"Only the workspace owner can remove a team member."},403);
 const statements=[];let action="";
 if(d.action==="record"){
 if(!canWriteRecords(a.role)||(a.scope!=="All"&&a.scope!==d.area))return json({error:"This record is outside your permissions."},403);
 if((a.type==="Organization"||scopedMember)&&(!d.profile||(!a.owner&&!await assignedPerson(d.space,d.profile,u.email,d.area))))return json({error:"Choose a person assigned to you for this work area."},403);
 if(d.profile&&!await db.prepare("SELECT 1 FROM patient_profiles WHERE id=? AND space=?").bind(d.profile,d.space).first())return json({error:"Choose a person in this workspace."},400);
 statements.push(db.prepare("INSERT INTO care_entries (id,space,profile_id,author,kind,area,title,body,progress,date,created) VALUES (?,?,?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),d.space,d.profile||null,u.email,d.kind,d.area,d.title,d.body,d.progress,d.date,now));action="Added "+d.kind+" in "+d.area;
 }
 if(d.action==="progress"){
 const e=await db.prepare("SELECT * FROM care_entries WHERE id=? AND space=? AND kind='Goal'").bind(d.id,d.space).first();
 if(!e||!canWriteRecords(a.role)||(a.scope!=="All"&&a.scope!==e.area))return json({error:"Goal access denied"},403);
 if((a.type==="Organization"||scopedMember)&&(!e.profile_id||(!a.owner&&!await assignedPerson(d.space,String(e.profile_id),u.email,String(e.area)))))return json({error:"This person is not assigned to your account."},403);
 statements.push(db.prepare("UPDATE care_entries SET progress=? WHERE id=? AND space=?").bind(d.progress,d.id,d.space));action="Goal "+d.id+" progress: "+e.progress+" → "+d.progress;
 }
 if(d.action==="complete"){
  const e=await db.prepare("SELECT area,kind,assignee,progress,profile_id FROM care_entries WHERE id=? AND space=?").bind(d.id,d.space).first<{area:string;kind:string;assignee:string|null;progress:number;profile_id:string|null}>();
  if(!e||e.kind!=="Follow-up"||e.assignee!==u.email||e.progress===100||!canWriteRecords(a.role)||(a.scope!=="All"&&a.scope!==e.area))return json({error:"This follow-up is unavailable or outside your assignment."},403);
  if((a.type==="Organization"||scopedMember)&&(!e.profile_id||!await assignedPerson(d.space,e.profile_id,u.email,e.area)))return json({error:"This person is not assigned to your account."},403);
  statements.push(db.prepare("UPDATE care_entries SET progress=100 WHERE id=? AND space=? AND assignee=? AND kind='Follow-up' AND progress<100").bind(d.id,d.space,u.email));
  action="Completed assigned follow-up "+d.id;
 }
 if(d.action==="assign"){
  const entry=await db.prepare("SELECT area,profile_id FROM care_entries WHERE id=? AND space=?").bind(d.id,d.space).first<{area:string;profile_id:string|null}>();
  const member=await db.prepare("SELECT 1 FROM care_members WHERE space=? AND email=? AND active=1 AND ((role='Parent / guardian' AND scope='All') OR (role IN ('Teacher','School administrator') AND scope='School' AND scope=?) OR (role IN ('Therapist','ABA provider','Speech therapist','Occupational therapist','Physical therapist','Doctor / healthcare provider','Nurse','Counselor') AND scope='Therapy' AND scope=?) OR (role IN ('Caregiver','Paid caregiver','DDD / support coordinator','Family member') AND scope='Home' AND scope=?))").bind(d.space,d.email.toLowerCase(),entry?.area||"",entry?.area||"",entry?.area||"").first();
  if(!entry||(!member&&d.email.toLowerCase()!==u.email))return json({error:"Choose an active workspace member."},400);
  if((a.type==="Organization"||scopedMember)&&(!entry.profile_id||(!a.owner&&!a.manager&&!await assignedPerson(d.space,entry.profile_id,u.email,entry.area))||(!await assignedPerson(d.space,entry.profile_id,d.email.toLowerCase(),entry.area)&&d.email.toLowerCase()!==u.email)))return json({error:"Assign this record only to a member who is assigned to its person and area."},400);
  statements.push(db.prepare("UPDATE care_entries SET assignee=? WHERE id=? AND space=?").bind(d.email.toLowerCase(),d.id,d.space));action="Assigned record "+d.id+" to "+d.email.toLowerCase();
 }
 if(d.action==="review"){
  const entry=await db.prepare("SELECT profile_id,area FROM care_entries WHERE id=? AND space=?").bind(d.id,d.space).first<{profile_id:string|null;area:string}>();if(!entry)return json({error:"Record not found."},404);
  if((a.type==="Organization"||scopedMember)&&(!entry.profile_id||(!a.owner&&!await assignedPerson(d.space,entry.profile_id,u.email,entry.area))))return json({error:"This person is not assigned to your account."},403);
  statements.push(db.prepare("UPDATE care_entries SET reviewed_at=? WHERE id=? AND space=?").bind(now,d.id,d.space));action="Reviewed record "+d.id;
 }
 if(d.action==="correct"||d.action==="delete-record"){
  const entry=await db.prepare("SELECT area,author,profile_id FROM care_entries WHERE id=? AND space=?").bind(d.id,d.space).first<{area:string;author:string;profile_id:string|null}>();
  if(!entry)return json({error:"Record not found."},404);
  if((a.type==="Organization"||scopedMember)&&(!entry.profile_id||(!a.owner&&!await assignedPerson(d.space,entry.profile_id,u.email,entry.area))))return json({error:"This person is not assigned to your account."},403);
  if(!a.owner&&(d.action==="delete-record"||entry.author!==u.email||!canWriteRecords(a.role)||a.scope!==entry.area))return json({error:"Record access denied."},403);
  if(d.action==="correct"){
   statements.push(db.prepare("UPDATE care_entries SET title=?,body=?,reviewed_at=NULL WHERE id=? AND space=?").bind(d.title,d.body,d.id,d.space));
   action="Corrected record "+d.id;
  }else{
   statements.push(db.prepare("DELETE FROM care_entries WHERE id=? AND space=?").bind(d.id,d.space));
   action="Deleted record "+d.id;
  }
 }
 if(d.action==="grant"){return json({error:"Use Invite team member so the person can accept access."},410);}

 if(d.action==="revoke"){
  const target=await db.prepare("SELECT role FROM care_members WHERE id=? AND space=?").bind(d.id,d.space).first<{role:string}>();
  if(target?.role==="Organization administrator"&&!a.owner)return json({error:"Only the workspace owner can revoke a delegated administrator."},403);
  statements.push(db.prepare("UPDATE care_invitations SET revoked_at=? WHERE space=? AND email=(SELECT email FROM care_members WHERE id=? AND space=?) AND accepted_at IS NULL AND revoked_at IS NULL").bind(now,d.space,d.id,d.space));statements.push(db.prepare("UPDATE care_profile_access SET revoked_at=? WHERE space=? AND email=(SELECT email FROM care_members WHERE id=? AND space=?) AND revoked_at IS NULL").bind(now,d.space,d.id,d.space));statements.push(db.prepare("UPDATE care_members SET active=0 WHERE id=? AND space=?").bind(d.id,d.space));action="Revoked membership "+d.id;
 }
 if(d.action==="remove-member"){
  const member=await db.prepare("SELECT email,role FROM care_members WHERE id=? AND space=?").bind(d.id,d.space).first<{email:string;role:string}>();
  if(!member)return json({error:"This person is no longer in this workspace."},404);
  if(member.role==="Organization administrator"&&!a.owner)return json({error:"Only the workspace owner can remove a delegated administrator."},403);
  if(member.email.toLowerCase()===u.email.toLowerCase())return json({error:"You cannot remove your own owner account from this workspace."},409);
  statements.push(db.prepare("UPDATE care_entries SET assignee=NULL,author=CASE WHEN author=? THEN 'Former workspace member' ELSE author END WHERE space=? AND (assignee=? OR author=?)").bind(member.email,d.space,member.email,member.email));
  statements.push(db.prepare("DELETE FROM care_messages WHERE space=? AND (sender=? OR recipient=?)").bind(d.space,member.email,member.email));
  statements.push(db.prepare("DELETE FROM care_invitations WHERE space=? AND email=?").bind(d.space,member.email));
  statements.push(db.prepare("DELETE FROM care_profile_access WHERE space=? AND lower(email)=lower(?)").bind(d.space,member.email));
  statements.push(db.prepare("UPDATE care_audit SET actor='Former workspace member',action=REPLACE(action,?,'Former workspace member') WHERE space=? AND (actor=? OR instr(action,?)>0)").bind(member.email,d.space,member.email,member.email));
  statements.push(db.prepare("DELETE FROM care_members WHERE id=? AND space=?").bind(d.id,d.space));
  action="Removed member from workspace";
 }
 statements.push(db.prepare("INSERT INTO care_audit (id,space,actor,action,created) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),d.space,u.email,action,now));
 await db.batch(statements);return json({saved:true});
 }catch{return json({error:"Not saved. Your draft is unchanged; please retry."},503);}
}
