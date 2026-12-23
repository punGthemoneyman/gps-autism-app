import { env } from "cloudflare:workers";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { rawDb } from "@/lib/raw-db";
import { validGrantSql } from "@/lib/care-policy";

const uuid = (value: string | null) => !!value && /^[0-9a-f-]{36}$/i.test(value);
const sameOrigin = (request: Request) => request.headers.get("origin") === new URL(request.url).origin;
const bucket = () => { if (!env.BUCKET) throw new Error("Image storage unavailable"); return env.BUCKET; };
const mediaType = (bytes: Uint8Array) => {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a) return "image/png";
  if (String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP") return "image/webp";
  if (String.fromCharCode(...bytes.slice(4,8)) === "ftyp") return "video/mp4";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "video/webm";
  return null;
};

async function accessibleEntry(entryId: string, userId: string, email: string) {
  return rawDb().prepare(`SELECT e.id,e.space,e.profile_id,e.area,e.author,e.title,e.body,s.owner,
    CASE WHEN s.owner=? THEN 1 ELSE 0 END AS is_owner,
    CASE WHEN s.owner=? THEN 'All' ELSE m.scope END AS member_scope
    FROM care_entries e JOIN care_spaces s ON s.id=e.space
    LEFT JOIN care_members m ON m.space=e.space AND m.email=? AND m.active=1 AND ${validGrantSql("m")}
    WHERE e.id=? AND (s.owner=? OR m.id IS NOT NULL) AND (s.owner=? OR m.scope='All' OR m.scope=e.area)
    AND (s.owner=? OR (s.type!='Organization' AND NOT EXISTS(SELECT 1 FROM care_profile_access x WHERE x.space=e.space AND lower(x.email)=lower(?))) OR EXISTS (SELECT 1 FROM care_profile_access a WHERE a.space=e.space AND a.profile=e.profile_id AND lower(a.email)=lower(?) AND a.scope=e.area AND a.revoked_at IS NULL AND EXISTS(SELECT 1 FROM institution_authorizations z WHERE z.space=a.space AND z.profile=a.profile AND lower(z.recipient_email)=lower(a.email) AND z.scope=a.scope AND z.status='Active' AND z.expires_at>?)))`)
    .bind(userId,userId,email,entryId,userId,userId,userId,email,email,Date.now())
    .first<{id:string;space:string;area:string;author:string;title:string;body:string;owner:string;is_owner:number;member_scope:string}>();
}

export async function GET(request: Request) {
  const user=await profileIdentity(); if(!user)return profileJson({error:"Sign in required."},401);
  const url=new URL(request.url), entry=url.searchParams.get("entry");
  if(!uuid(entry))return profileJson({error:"Choose a care update."},400);
  try{
    const access=await accessibleEntry(entry!,user.id,user.email); if(!access)return profileJson({error:"This care update is not available to you."},403);
    const media=await rawDb().prepare("SELECT object_key,mime FROM care_entry_media WHERE entry_id=? AND space=?").bind(entry,access.space).first<{object_key:string;mime:string}>();
    if(!media)return profileJson({error:"No picture is attached to this update."},404);
    const object=await bucket().get(media.object_key); if(!object)return profileJson({error:"Picture unavailable."},404);
    return new Response(object.body,{headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox","Content-Type":media.mime}});
  }catch{return profileJson({error:"Picture unavailable. Please retry."},503);}
}

export async function POST(request: Request) {
  const user=await profileIdentity(); if(!user)return profileJson({error:"Sign in required."},401);
  if(!sameOrigin(request))return profileJson({error:"Invalid origin."},403);
  if(Number(request.headers.get("content-length"))>21_100_000)return profileJson({error:"Choose a photo or video under 20 MB."},413);
  const form=await request.formData().catch(()=>null), entryId=form?.get("entryId"), file=form?.get("photo");
  if(typeof entryId!=="string"||!uuid(entryId)||!(file instanceof File))return profileJson({error:"Choose a care update and a photo."},400);
  if(file.size>20_000_000)return profileJson({error:"Choose a photo or video under 20 MB."},413);
  try{
    const entry=await accessibleEntry(entryId,user.id,user.email);
    if(!entry)return profileJson({error:"Care update access denied."},403);
    if(!entry.is_owner&&entry.author.toLowerCase()!==user.email)return profileJson({error:"You can add a picture only to your own update."},403);
    const bytes=new Uint8Array(await file.arrayBuffer()), mime=mediaType(bytes);
    if(!mime)return profileJson({error:"Choose a JPG, PNG, WebP, MP4 or WebM file."},415);
    const db=rawDb(), key=`care-entry/${crypto.randomUUID()}`, now=Date.now();
    await bucket().put(key,bytes,{httpMetadata:{contentType:mime}});
    try{
      const previous=await db.prepare("SELECT object_key FROM care_entry_media WHERE entry_id=?").bind(entryId).first<{object_key:string}>();
      await db.prepare(`INSERT INTO care_entry_media(id,entry_id,space,object_key,mime,size,author_id,created_at) VALUES(?,?,?,?,?,?,?,?)
        ON CONFLICT(entry_id) DO UPDATE SET object_key=excluded.object_key,mime=excluded.mime,size=excluded.size,author_id=excluded.author_id,created_at=excluded.created_at`)
        .bind(crypto.randomUUID(),entryId,entry.space,key,mime,bytes.length,user.id,now).run();
      if(previous?.object_key&&previous.object_key!==key)await bucket().delete(previous.object_key);
    }catch(error){await bucket().delete(key);throw error;}
    return profileJson({saved:true},201);
  }catch{return profileJson({error:"Picture could not be saved. Your update is still there; please retry the picture."},503);}
}
