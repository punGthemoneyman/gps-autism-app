import { env } from "cloudflare:workers";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { rawDb } from "@/lib/raw-db";
import { hasFamilyPlus } from "@/lib/family-plus";

export async function GET(request:Request){
 const user=await profileIdentity();if(!user)return profileJson({error:"Sign in required."},401);
 if(!await hasFamilyPlus(user.id))return profileJson({error:"Community media requires Family Plus."},402);
 const postId=new URL(request.url).searchParams.get("post");if(!postId||!/^[0-9a-f-]{36}$/i.test(postId))return profileJson({error:"Choose a community post."},400);
 const db=rawDb();
 try{
  const profile=await db.prepare("SELECT joined FROM community_profiles WHERE user_id=?").bind(user.id).first<{joined:number}>();if(!profile?.joined)return profileJson({error:"Join the community first."},403);
  const post=await db.prepare(`SELECT p.media_key,p.media_mime FROM community_posts p JOIN community_profiles a ON a.user_id=p.author_id AND a.joined=1 WHERE p.id=? AND p.media_key IS NOT NULL AND (p.group_id IS NULL OR EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=p.group_id AND gm.user_id=?)) AND NOT EXISTS(SELECT 1 FROM community_blocks b WHERE (b.blocker_id=? AND b.blocked_id=p.author_id) OR (b.blocker_id=p.author_id AND b.blocked_id=?)) AND NOT EXISTS(SELECT 1 FROM community_reports r WHERE r.post_id=p.id AND r.reporter_id=?)`).bind(postId,user.id,user.id,user.id,user.id).first<{media_key:string;media_mime:string}>();
  if(!post)return profileJson({error:"This media is not available."},404);if(!env.BUCKET)return profileJson({error:"Media is unavailable."},503);
  const obj=await env.BUCKET.get(post.media_key);if(!obj)return profileJson({error:"Media is unavailable."},404);
  return new Response(obj.body,{headers:{"Content-Type":post.media_mime,"Content-Length":String(obj.size),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox"}});
 }catch{return profileJson({error:"Media is unavailable."},503)}
}
