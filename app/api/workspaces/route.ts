import { env } from "cloudflare:workers";
import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";

const input = z.object({ space: z.string().uuid(), confirmation: z.string().trim().min(1).max(120) }).strict();

export async function POST(request: Request) {
  const user = await profileIdentity();
  if (!user) return profileJson({ error: "Sign in required." }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  const data = input.safeParse(await request.json().catch(() => null));
  if (!data.success) return profileJson({ error: "Enter the workspace name to confirm deletion." }, 400);

  try {
    const db = rawDb();
    const space = await db.prepare("SELECT id,name FROM care_spaces WHERE id=? AND owner=?").bind(data.data.space,user.id).first<{id:string;name:string}>();
    if (!space) return profileJson({ error: "Workspace not found or you are not its owner." }, 404);
    if (data.data.confirmation !== space.name) return profileJson({ error: "The name does not match. Nothing was deleted." }, 409);

    const profiles = (await db.prepare("SELECT id FROM patient_profiles WHERE space=?").bind(space.id).all<{id:string}>()).results;
    const media = (await db.prepare("SELECT object_key FROM care_entry_media WHERE space=?").bind(space.id).all<{object_key:string}>()).results;
    await db.batch([
      db.prepare("DELETE FROM care_entry_media WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM patient_updates WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM care_entries WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM care_messages WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM permission_drafts WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM institution_settings WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM care_profile_access WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM care_audit WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM care_invitations WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM care_members WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM patient_profiles WHERE space=?").bind(space.id),
      db.prepare("DELETE FROM care_spaces WHERE id=? AND owner=?").bind(space.id,user.id),
    ]);

    let storageCleaned = true;
    try {
      if (!env.BUCKET) throw Error("Image storage unavailable");
      await Promise.all([
        env.BUCKET.delete(`space/${space.id}`),
        ...profiles.map(profile => env.BUCKET!.delete(`patient/${space.id}/${profile.id}`)),
        ...media.map(item => env.BUCKET!.delete(item.object_key)),
      ]);
    } catch { storageCleaned = false; }
    return profileJson({ deleted: true, storageCleaned });
  } catch {
    return profileJson({ error: "Workspace deletion failed. Refresh the workspace list and check its status before retrying." }, 503);
  }
}
