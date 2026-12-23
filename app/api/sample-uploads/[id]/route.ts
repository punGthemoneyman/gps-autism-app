import { env } from "cloudflare:workers";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";

async function owned(id:string) {
  const user=await profileIdentity();
  if (!user) return {error:profileJson({error:"Sign in required."},401)};
  const row=await rawDb().prepare("SELECT filename,mime FROM sample_uploads WHERE id=? AND owner_id=?").bind(id,user.id).first<{filename:string;mime:string}>();
  if (!row) return {error:profileJson({error:"File not found."},404)};
  return {user,row};
}
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}) {
  try {
    const {id}=await params, match=await owned(id);
    if (match.error) return match.error;
    if(!env.BUCKET)return profileJson({error:"File storage unavailable."},503);
    const object=await env.BUCKET.get(`samples/${match.user!.id}/${id}`);
    if (!object) return profileJson({error:"File not found."},404);
    await rawDb().prepare("INSERT INTO personal_audit(id,owner_id,actor_id,action,subject_id,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),match.user!.id,match.user!.id,"Downloaded sample file",id,Date.now()).run();
    const filename=encodeURIComponent(match.row!.filename);
    return new Response(object.body,{headers:{"Content-Type":match.row!.mime,"Content-Disposition":`attachment; filename*=UTF-8''${filename}`,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox"}});
  } catch {return profileJson({error:"Could not download this file."},503);}
}
export async function DELETE(req:Request,{params}:{params:Promise<{id:string}>}) {
  if (req.headers.get("origin")!==new URL(req.url).origin) return profileJson({error:"Invalid origin."},403);
  try {
    const {id}=await params, match=await owned(id);
    if (match.error) return match.error;
    if(!env.BUCKET)return profileJson({error:"File storage unavailable."},503);
    await env.BUCKET.delete(`samples/${match.user!.id}/${id}`);
    const db=rawDb();await db.batch([
      db.prepare("DELETE FROM sample_uploads WHERE id=? AND owner_id=?").bind(id,match.user!.id),
      db.prepare("INSERT INTO personal_audit(id,owner_id,actor_id,action,subject_id,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),match.user!.id,match.user!.id,"Deleted sample file",id,Date.now()),
    ]);
    return profileJson({deleted:true});
  } catch {return profileJson({error:"Could not delete this file."},503);}
}
