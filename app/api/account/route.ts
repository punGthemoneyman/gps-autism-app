import { env } from "cloudflare:workers";
import { z } from "zod";
import { digest } from "@/lib/email-auth";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { rawDb } from "@/lib/raw-db";

const input=z.object({confirmEmail:z.string().trim().email().max(254)}).strict();
export async function DELETE(req:Request){
 const user=await profileIdentity();if(!user)return profileJson({error:"Sign in required."},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return profileJson({error:"Invalid origin."},403);
 const parsed=input.safeParse(await req.json().catch(()=>null));if(!parsed.success||parsed.data.confirmEmail.toLowerCase()!==user.email.toLowerCase())return profileJson({error:"Type your signed-in email address exactly to confirm account deletion."},400);
 try{
  const db=rawDb(),owned=await db.prepare("SELECT id FROM care_spaces WHERE owner=? LIMIT 1").bind(user.id).first();
  if(owned)return profileJson({error:"This account owns a family or organization workspace. Transfer ownership before deleting your account so shared records stay available."},409);
  const paid=await db.prepare("SELECT 1 FROM billing_subscriptions WHERE user_id=? AND status IN ('active','trialing','grace_period','past_due') LIMIT 1").bind(user.id).first();
  if(paid)return profileJson({error:"This account has an active or unresolved subscription. Cancel it with the billing provider before deleting your account."},409);
  const [uploads,communityMedia,careMedia]=await Promise.all([
   db.prepare("SELECT id FROM sample_uploads WHERE owner_id=?").bind(user.id).all<{id:string}>(),
   db.prepare("SELECT media_key AS key FROM community_posts WHERE author_id=? AND media_key LIKE ? AND source_entry IS NULL").bind(user.id,`community/${user.id}/%`).all<{key:string}>(),
   db.prepare("SELECT object_key AS key FROM care_entry_media WHERE author_id=?").bind(user.id).all<{key:string}>(),
  ]);
  const emptyGroupMedia=await db.prepare(`SELECT p.media_key AS key FROM community_posts p WHERE p.group_id IN (SELECT g.id FROM community_groups g WHERE g.creator_id=? AND NOT EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=g.id AND gm.user_id<>?)) AND p.media_key IS NOT NULL AND p.source_entry IS NULL`).bind(user.id,user.id).all<{key:string}>();
  const keys=[...uploads.results.map(x=>`samples/${user.id}/${x.id}`),...communityMedia.results.map(x=>x.key),...emptyGroupMedia.results.map(x=>x.key),...careMedia.results.map(x=>x.key),`person/${user.id}`];
  if(keys.length&&!env.BUCKET)return profileJson({error:"File storage is unavailable, so your account and files were kept. Please retry later."},503);
  if(env.BUCKET)await Promise.all(keys.map(key=>env.BUCKET!.delete(key)));
  const email=user.email.toLowerCase(),hash=await digest(email),marker="Removed account "+hash.slice(0,12),now=Date.now();
  await db.batch([
   db.prepare("INSERT INTO blocked_accounts(email_hash,removed_at,removed_by) VALUES(?,?,?) ON CONFLICT(email_hash) DO NOTHING").bind(hash,now,email),
   db.prepare("UPDATE care_audit SET actor=?,action=REPLACE(action,?,'Removed account') WHERE actor=? OR action LIKE '%'||?||'%'").bind(marker,email,email,email),
   db.prepare("UPDATE care_entries SET assignee=NULL WHERE assignee=?").bind(email),db.prepare("DELETE FROM care_entries WHERE author=?").bind(email),db.prepare("DELETE FROM patient_updates WHERE author=?").bind(email),
   db.prepare("DELETE FROM care_messages WHERE sender=? OR recipient=?").bind(email,email),db.prepare("DELETE FROM care_profile_access WHERE lower(email)=lower(?) OR lower(granted_by)=lower(?)").bind(email,email),db.prepare("DELETE FROM care_members WHERE email=?").bind(email),db.prepare("DELETE FROM care_invitations WHERE email=? OR invited_by=?").bind(email,email),
   db.prepare("UPDATE community_posts SET media_key=NULL,media_mime=NULL WHERE media_key IN (SELECT object_key FROM care_entry_media WHERE author_id=?)").bind(user.id),db.prepare("DELETE FROM care_entry_media WHERE author_id=?").bind(user.id),
   db.prepare("DELETE FROM support_events WHERE case_id IN (SELECT id FROM support_cases WHERE owner_id=?)").bind(user.id),db.prepare("DELETE FROM support_cases WHERE owner_id=?").bind(user.id),
   db.prepare("DELETE FROM sample_uploads WHERE owner_id=?").bind(user.id),db.prepare("DELETE FROM personal_audit WHERE owner_id=? OR actor_id=?").bind(user.id,user.id),db.prepare("DELETE FROM app_states WHERE user_id=?").bind(user.id),db.prepare("DELETE FROM safety_plans WHERE user_id=?").bind(user.id),db.prepare("DELETE FROM team_preferences WHERE user_id=?").bind(user.id),
   db.prepare("DELETE FROM community_comments WHERE author_id=? OR post_id IN (SELECT id FROM community_posts WHERE author_id=? OR group_id IN (SELECT g.id FROM community_groups g WHERE g.creator_id=? AND NOT EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=g.id AND gm.user_id<>?)))").bind(user.id,user.id,user.id,user.id),
   db.prepare("DELETE FROM community_reactions WHERE user_id=? OR post_id IN (SELECT id FROM community_posts WHERE author_id=? OR group_id IN (SELECT g.id FROM community_groups g WHERE g.creator_id=? AND NOT EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=g.id AND gm.user_id<>?)))").bind(user.id,user.id,user.id,user.id),
   db.prepare("DELETE FROM community_event_rsvps WHERE user_id=? OR post_id IN (SELECT id FROM community_posts WHERE author_id=? OR group_id IN (SELECT g.id FROM community_groups g WHERE g.creator_id=? AND NOT EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=g.id AND gm.user_id<>?)))").bind(user.id,user.id,user.id,user.id),
   db.prepare("DELETE FROM community_reports WHERE reporter_id=? OR post_id IN (SELECT id FROM community_posts WHERE author_id=? OR group_id IN (SELECT g.id FROM community_groups g WHERE g.creator_id=? AND NOT EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=g.id AND gm.user_id<>?)))").bind(user.id,user.id,user.id,user.id),
   db.prepare("DELETE FROM community_posts WHERE author_id=? OR group_id IN (SELECT g.id FROM community_groups g WHERE g.creator_id=? AND NOT EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=g.id AND gm.user_id<>?))").bind(user.id,user.id,user.id),
   db.prepare("DELETE FROM community_connections WHERE requester_id=? OR recipient_id=?").bind(user.id,user.id),db.prepare("DELETE FROM community_messages WHERE sender_id=? OR recipient_id=?").bind(user.id,user.id),db.prepare("DELETE FROM community_blocks WHERE blocker_id=? OR blocked_id=?").bind(user.id,user.id),db.prepare("DELETE FROM community_group_members WHERE user_id=?").bind(user.id),
   db.prepare("UPDATE community_groups SET creator_id=(SELECT user_id FROM community_group_members WHERE group_id=community_groups.id ORDER BY joined_at LIMIT 1) WHERE creator_id=? AND EXISTS(SELECT 1 FROM community_group_members WHERE group_id=community_groups.id)").bind(user.id),
   db.prepare("DELETE FROM community_group_members WHERE group_id IN (SELECT id FROM community_groups WHERE creator_id=?)").bind(user.id),db.prepare("DELETE FROM community_groups WHERE creator_id=?").bind(user.id),db.prepare("DELETE FROM community_recommendations WHERE author_id=?").bind(user.id),db.prepare("DELETE FROM community_profiles WHERE user_id=?").bind(user.id),
   db.prepare("DELETE FROM person_profiles WHERE user_id=? OR email=?").bind(user.id,email),db.prepare("DELETE FROM email_sessions WHERE email=?").bind(email),db.prepare("DELETE FROM email_login_codes WHERE email=?").bind(email),db.prepare("DELETE FROM email_accounts WHERE email=?").bind(email),db.prepare("DELETE FROM billing_accounts WHERE user_id=?").bind(user.id),db.prepare("DELETE FROM billing_subscriptions WHERE user_id=?").bind(user.id),
  ]);
  return profileJson({deleted:true,message:"Your GPS Autism account and personal content were deleted. Shared patient profiles and family workspaces were kept. Your external sign-in provider account is unchanged."});
 }catch{return profileJson({error:"Account deletion did not finish. Your account may still be active; please retry or contact support."},503)}
}
