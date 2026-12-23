import { env } from "cloudflare:workers";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson, spaceAccess } from "@/lib/profile-access";

const typeOfImage = (bytes: Uint8Array) => {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a) return "image/png";
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
};
const mimeHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" };
const imageBucket = () => {
  if (!env.BUCKET) throw Error("Image storage unavailable");
  return env.BUCKET;
};

async function target(req: Request, write: boolean) {
  const u = await profileIdentity();
  if (!u) return { error: profileJson({ error: "Sign in required." }, 401) };
  const url = new URL(req.url);
  const space = url.searchParams.get("space");
  const profile = url.searchParams.get("profile");
  if (profile) {
    if (!space || !/^[0-9a-f-]{36}$/i.test(profile)) return { error: profileJson({ error: "Invalid patient profile." }, 400) };
    const access = await spaceAccess(space,u);
    if (!access) return { error: profileJson({ error: "Profile access denied." }, 403) };
    if (write && !access.canEditPatient) return { error: profileJson({ error: "Only the owner or an invited parent with full access can change this patient photo." }, 403) };
    const row = await rawDb().prepare("SELECT avatar_version FROM patient_profiles WHERE id=? AND space=?").bind(profile,space).first<{avatar_version:number}>();
    if (!row) return { error: profileJson({ error: "Patient profile not found." }, 404) };
    const org=await rawDb().prepare("SELECT type,owner FROM care_spaces WHERE id=?").bind(space).first<{type:string;owner:string}>();
    const hasProfileGrant=org?.type==="Organization"||!!await rawDb().prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(space,u.email).first();
    if(hasProfileGrant&&org?.owner!==u.id){
      const assigned=await rawDb().prepare("SELECT 1 FROM care_profile_access a JOIN care_members m ON m.space=a.space AND lower(m.email)=lower(a.email) AND m.active=1 WHERE a.space=? AND a.profile=? AND lower(a.email)=lower(?) AND a.revoked_at IS NULL AND (a.scope=m.scope OR m.scope='All') AND EXISTS(SELECT 1 FROM institution_authorizations z WHERE z.space=a.space AND z.profile=a.profile AND lower(z.recipient_email)=lower(a.email) AND z.scope=a.scope AND z.status='Active' AND z.expires_at>?)").bind(space,profile,u.email,Date.now()).first();
      if(!assigned)return { error: profileJson({ error: "This person's profile is not assigned to your account." }, 403) };
    }
    return { key: "patient/" + space + "/" + profile, space, patient: profile, version: row.avatar_version };
  }
  if (space) {
    const access = await spaceAccess(space,u);
    if (!access) return { error: profileJson({ error: "Workspace access denied." }, 403) };
    if (write && !access.owner) return { error: profileJson({ error: "Only the owner can change this workspace photo." }, 403) };
    return { key: "space/" + space, space, version: access.version };
  }
  const email = url.searchParams.get("email")?.toLowerCase();
  if (email && email !== u.email) return { error: profileJson({ error: "Profile access denied." }, 403) };
  return { key: "person/" + u.id, user: u, version: 0 };
}

export async function GET(req: Request) {
  const u = await profileIdentity();
  if (!u) return profileJson({ error: "Sign in required." }, 401);
  const url = new URL(req.url);
  const email = url.searchParams.get("email")?.toLowerCase();
  const space = url.searchParams.get("space");
  try {
    let key: string;
    if (email && space) {
      if (!await spaceAccess(space,u)) return profileJson({ error: "Workspace access denied." }, 403);
      const p = await rawDb().prepare("SELECT p.user_id FROM person_profiles p WHERE p.email=? AND (EXISTS (SELECT 1 FROM care_members m WHERE m.space=? AND m.email=p.email AND m.active=1) OR EXISTS (SELECT 1 FROM care_spaces s WHERE s.id=? AND s.owner=p.user_id))").bind(email,space,space).first<{ user_id: string }>();
      if (!p) return profileJson({ error: "No visible photo." }, 404);
      key = "person/" + p.user_id;
    } else {
      const t = await target(req,false);
      if (t.error) return t.error;
      key = t.key!;
    }
    const object = await imageBucket().get(key);
    if (!object) return profileJson({ error: "No photo yet." }, 404);
    return new Response(object.body, { headers: { ...mimeHeaders, "Content-Type": object.httpMetadata?.contentType ?? "image/jpeg" } });
  } catch { return profileJson({ error: "Photo unavailable." }, 503); }
}

async function change(req: Request, remove: boolean) {
  if (req.headers.get("origin") !== new URL(req.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  try {
    const t = await target(req,true);
    if (t.error) return t.error;
    if (!remove) {
      if (Number(req.headers.get("content-length")) > 2_000_000) return profileJson({ error: "Choose a photo under 2 MB." }, 413);
      const bytes = new Uint8Array(await req.arrayBuffer());
      if (bytes.length > 2_000_000) return profileJson({ error: "Choose a photo under 2 MB." }, 413);
      const contentType = typeOfImage(bytes);
      if (!contentType) return profileJson({ error: "Choose a JPG, PNG or WebP photo." }, 400);
      await imageBucket().put(t.key!,bytes,{ httpMetadata: { contentType } });
    } else await imageBucket().delete(t.key!);
    const version = Date.now();
    if (t.patient) await rawDb().prepare("UPDATE patient_profiles SET avatar_version=? WHERE id=? AND space=?").bind(remove ? 0 : version,t.patient,t.space).run();
    else if (t.space) await rawDb().prepare("UPDATE care_spaces SET avatar_version=? WHERE id=?").bind(remove ? 0 : version,t.space).run();
    else await rawDb().prepare(`INSERT INTO person_profiles (user_id,email,name,connection,bio,avatar_version) VALUES (?,?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET avatar_version=excluded.avatar_version`).bind(t.user!.id,t.user!.email,"","","",remove ? 0 : version).run();
    return profileJson({ saved: true, avatarVersion: remove ? 0 : version });
  } catch { return profileJson({ error: "Photo could not be saved. Please retry." }, 503); }
}
export const PUT = (req: Request) => change(req,false);
export const DELETE = (req: Request) => change(req,true);
