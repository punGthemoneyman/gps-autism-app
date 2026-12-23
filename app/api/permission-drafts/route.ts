import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson, spaceAccess } from "@/lib/profile-access";

const input=z.object({
 space:z.string().uuid(),
 discloser:z.string().email().max(254),
 recipient:z.string().email().max(254),
 recordCategory:z.enum(["School records","Health information","Other records"]),
 purpose:z.string().trim().min(10).max(300),
 signerName:z.string().trim().min(2).max(100),
}).strict();
async function familyOwner(space:string,u:{id:string;email:string}) {
 const a=await spaceAccess(space,u);
 if(!a?.owner)return false;
 const row=await rawDb().prepare("SELECT type FROM care_spaces WHERE id=?").bind(space).first<{type:string}>();
 return row?.type==="Family";
}

export async function GET(req:Request){
 const u=await profileIdentity();if(!u)return profileJson({error:"Sign in required."},401);
 const space=new URL(req.url).searchParams.get("space");
 if(!space||!z.string().uuid().safeParse(space).success)return profileJson({error:"Choose a workspace."},400);
 try{
  if(!await familyOwner(space,u))return profileJson({error:"Only a Family workspace owner can view permission drafts."},403);
  const result=await rawDb().prepare("SELECT id,discloser,recipient,record_category AS recordCategory,purpose,signer_name AS signerName,status,created,withdrawn FROM permission_drafts WHERE space=? ORDER BY created DESC LIMIT 100").bind(space).all();
  return profileJson({drafts:result.results});
 }catch{return profileJson({error:"Permission drafts unavailable."},503)}
}
export async function POST(req:Request){
 const u=await profileIdentity();if(!u)return profileJson({error:"Sign in required."},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return profileJson({error:"Invalid origin."},403);
 let parsed;
 try{const raw=await req.text();if(raw.length>1800)return profileJson({error:"Request too large."},413);parsed=input.safeParse(JSON.parse(raw));}catch{return profileJson({error:"Invalid request."},400)}
 if(!parsed.success)return profileJson({error:"Choose two different active people, a record category and purpose."},400);
 const d=parsed.data,discloser=d.discloser.toLowerCase(),recipient=d.recipient.toLowerCase();
 if(discloser===recipient)return profileJson({error:"Choose different people."},400);
 try{
  if(!await familyOwner(d.space,u))return profileJson({error:"Only a Family workspace owner can create drafts."},403);
  const db=rawDb();
  const people=(await db.prepare(`SELECT actor AS email FROM care_audit WHERE space=? AND action='Created workspace'
      UNION SELECT email FROM care_members WHERE space=? AND active=1`).bind(d.space,d.space).all()).results.map(x=>String(x.email).toLowerCase());
  if(!people.includes(discloser)||!people.includes(recipient))return profileJson({error:"Choose current workspace members."},400);
  const id=crypto.randomUUID(),now=Date.now();
  await db.batch([
   db.prepare("INSERT INTO permission_drafts(id,space,creator_id,discloser,recipient,record_category,purpose,signer_name,status,created) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(id,d.space,u.id,discloser,recipient,d.recordCategory,d.purpose,d.signerName,"Draft for review",now),
   db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),d.space,u.email,"Created permission draft for "+recipient,now),
  ]);
  return profileJson({id,status:"Draft for review"},201);
 }catch{return profileJson({error:"Draft was not saved. Try again."},503)}
}
export async function DELETE(req:Request){
 const u=await profileIdentity();if(!u)return profileJson({error:"Sign in required."},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return profileJson({error:"Invalid origin."},403);
 let d;
 try{d=z.object({space:z.string().uuid(),id:z.string().uuid()}).strict().parse(await req.json());}catch{return profileJson({error:"Invalid request."},400)}
 try{
  if(!await familyOwner(d.space,u))return profileJson({error:"Only a Family workspace owner can withdraw a draft."},403);
  const db=rawDb(),now=Date.now();
  const result=await db.prepare("UPDATE permission_drafts SET status='Withdrawn',withdrawn=? WHERE id=? AND space=? AND status='Draft for review'").bind(now,d.id,d.space).run();
  if(!result.meta.changes)return profileJson({error:"This draft is no longer active."},404);
  await db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),d.space,u.email,"Withdrew permission draft "+d.id,now).run();
  return profileJson({withdrawn:true});
 }catch{return profileJson({error:"Draft could not be withdrawn."},503)}
}
