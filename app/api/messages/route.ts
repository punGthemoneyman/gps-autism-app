import { validGrantSql } from "@/lib/care-policy";
import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson, spaceAccess } from "@/lib/profile-access";

export const coordinationTemplates = {
  schedule: "Could we schedule a time to talk?",
  goal: "Please review the shared goal when you have time.",
  question: "I have a coordination question. Can you message me here?",
  channel: "I have information for you. What approved channel should we use to discuss it?",
  thanks: "Thank you for your update.",
} as const;
const schema = z.object({
  space: z.string().uuid(),
  to: z.string().email().max(254),
  body: z.string().trim().min(1).max(600),
  acknowledged: z.literal(true),
}).strict();

async function member(space:string,email:string,ownerId?:string) {
  const db=rawDb();
  if (ownerId) {
    const s=await db.prepare("SELECT 1 FROM care_spaces WHERE id=? AND owner=?").bind(space,ownerId).first();
    if (s) return true;
  }
  const m=await db.prepare(`SELECT 1 FROM care_members WHERE space=? AND email=? AND active=1 AND ${validGrantSql()}`).bind(space,email).first();
  return !!m;
}
async function activeRecipient(space:string,email:string) {
  const db=rawDb();
  const memberFound=await member(space,email);
  if(memberFound)return true;
  const s=await db.prepare(`SELECT 1 FROM care_spaces WHERE id=? AND COALESCE(owner_email,
    (SELECT actor FROM care_audit WHERE space=care_spaces.id AND action='Created workspace' ORDER BY created LIMIT 1))=?`).bind(space,email).first();
  return !!s;
}
async function visibleRecipient(space:string,sender:string,recipient:string,owner:boolean) {
 const db=rawDb();
 const workspaceOwner=await db.prepare(`SELECT COALESCE(owner_email,
   (SELECT actor FROM care_audit WHERE space=care_spaces.id AND action='Created workspace' ORDER BY created LIMIT 1)) AS email
   FROM care_spaces WHERE id=?`).bind(space).first<{email:string}>();
 if(workspaceOwner?.email===recipient)return true;
 const senderScoped=await db.prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(space,sender).first();
 const recipientScoped=await db.prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(space,recipient).first();
 if(senderScoped)return workspaceOwner?.email===recipient;
 if(recipientScoped)return owner&&workspaceOwner?.email===sender;
 if(owner)return activeRecipient(space,recipient);
 const senderMember=await db.prepare(`SELECT scope FROM care_members WHERE space=? AND email=? AND active=1 AND ${validGrantSql()}`).bind(space,sender).first<{scope:string}>();
 const target=await db.prepare(`SELECT scope FROM care_members WHERE space=? AND email=? AND active=1 AND ${validGrantSql()}`).bind(space,recipient).first<{scope:string}>();
 return !!senderMember&&!!target&&(senderMember.scope==="All"||senderMember.scope===target.scope);
}

export async function GET(req:Request) {
  const u=await profileIdentity();
  if(!u)return profileJson({error:"Sign in to read messages."},401);
  const url=new URL(req.url),space=url.searchParams.get("space"),other=url.searchParams.get("with")?.toLowerCase();
  if(!space||!z.string().uuid().safeParse(space).success)return profileJson({error:"Choose a workspace."},400);
  try{
    const access=await spaceAccess(space,u);if(!access)return profileJson({error:"Workspace access denied."},403);
    if(other){
      if(other===u.email||!z.string().email().safeParse(other).success||!await visibleRecipient(space,u.email,other,!!access.owner))return profileJson({error:"This person is not available for messaging in your shared area."},403);
      const rows=await rawDb().prepare(`SELECT id,sender,recipient,template AS body,created FROM care_messages
        WHERE space=? AND ((sender=? AND recipient=?) OR (sender=? AND recipient=?))
        ORDER BY created DESC LIMIT 100`).bind(space,u.email,other,other,u.email).all();
      return profileJson({messages:rows.results.reverse()});
    }
    const scoped=await rawDb().prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(space,u.email).first();
    const owner=await rawDb().prepare("SELECT lower(COALESCE(owner_email,(SELECT actor FROM care_audit WHERE space=care_spaces.id AND action='Created workspace' ORDER BY created LIMIT 1))) AS email FROM care_spaces WHERE id=?").bind(space).first<{email:string}>();
    const rows=scoped?await rawDb().prepare(`SELECT CASE WHEN sender=? THEN recipient ELSE sender END AS email,COUNT(*) AS count,MAX(created) AS latest FROM care_messages WHERE space=? AND ((sender=? AND recipient=?) OR (sender=? AND recipient=?)) GROUP BY CASE WHEN sender=? THEN recipient ELSE sender END ORDER BY latest DESC`).bind(u.email,space,u.email,owner?.email,u.email,u.email,u.email,u.email).all():await rawDb().prepare(`SELECT CASE WHEN sender=? THEN recipient ELSE sender END AS email,
      COUNT(*) AS count, MAX(created) AS latest FROM care_messages
      WHERE space=? AND (sender=? OR recipient=?)
      GROUP BY CASE WHEN sender=? THEN recipient ELSE sender END ORDER BY latest DESC`).bind(u.email,space,u.email,u.email,u.email).all();
    return profileJson({threads:rows.results});
  }catch{return profileJson({error:"Messages are unavailable. Please retry."},503)}
}

export async function POST(req:Request) {
  const u=await profileIdentity();
  if(!u)return profileJson({error:"Sign in to message your team."},401);
  if(req.headers.get("origin")!==new URL(req.url).origin)return profileJson({error:"Invalid origin."},403);
  let parsed;
  try {
    const raw=await req.text();
  if(raw.length>3000)return profileJson({error:"Message is too long."},413);
    parsed=schema.safeParse(JSON.parse(raw));
  }catch{return profileJson({error:"Invalid message."},400)}
  if(!parsed.success)return profileJson({error:"Choose a member and write a message (600 characters max)."},400);
  const {space,body}=parsed.data,to=parsed.data.to.toLowerCase();
  if(to===u.email)return profileJson({error:"Choose another team member."},400);
  try {
    const access=await spaceAccess(space,u);if(!access)return profileJson({error:"Workspace access denied."},403);
    if(!await visibleRecipient(space,u.email,to,!!access.owner))return profileJson({error:"This person is not available for messaging in your shared area."},403);
    const id=crypto.randomUUID(),now=Date.now(),db=rawDb();
    await db.batch([
      db.prepare("INSERT INTO care_messages(id,space,sender,recipient,template,created) VALUES(?,?,?,?,?,?)").bind(id,space,u.email,to,body,now),
      db.prepare("INSERT INTO care_audit(id,space,actor,action,created) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),space,u.email,"Acknowledged notice and sent a care-team message",now),
    ]);
    return profileJson({id,sent:true},201);
  }catch{return profileJson({error:"Message was not sent. Try again."},503)}
}
