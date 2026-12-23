import { env } from "cloudflare:workers";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { rawDb } from "@/lib/raw-db";

const noStore = { "Cache-Control": "no-store" };
const spaceIds = (owner: string) => rawDb().prepare("SELECT id FROM care_spaces WHERE owner=?").bind(owner).all<{ id: string }>();

export async function GET() {
  const user = await profileIdentity();
  if (!user) return profileJson({ error: "Sign in required." }, 401);
  try {
    const db = rawDb();
    const spaces = await spaceIds(user.id);
    const counts = await Promise.all([
      db.prepare("SELECT COUNT(*) AS n FROM care_entries WHERE space IN (SELECT id FROM care_spaces WHERE owner=?)").bind(user.id).first<{ n: number }>(),
      db.prepare("SELECT COUNT(*) AS n FROM care_invitations WHERE space IN (SELECT id FROM care_spaces WHERE owner=?)").bind(user.id).first<{ n: number }>(),
      db.prepare("SELECT COUNT(*) AS n FROM sample_uploads WHERE owner_id=?").bind(user.id).first<{ n: number }>(),
      db.prepare("SELECT COUNT(*) AS n FROM support_cases WHERE owner_id=?").bind(user.id).first<{ n: number }>(),
    ]);
    return Response.json({ workspaces: spaces.results.length, records: counts[0]?.n||0, invitations: counts[1]?.n||0, files: counts[2]?.n||0, supportRequests: counts[3]?.n||0 }, { headers: noStore });
  } catch { return profileJson({ error: "Could not inspect your data. Try again." }, 503); }
}

export async function POST(req: Request) {
  const user = await profileIdentity();
  if (!user) return profileJson({ error: "Sign in required." }, 401);
  if (req.headers.get("origin") !== new URL(req.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  const body = await req.json().catch(() => null) as { confirmation?: unknown } | null;
  if (!body || Object.keys(body).length !== 1 || body.confirmation !== "CLEAR MY TEST DATA") return profileJson({ error: "Confirmation required." }, 400);
  try {
    const db = rawDb();
    const spaces = (await spaceIds(user.id)).results;
    const files = (await db.prepare("SELECT id FROM sample_uploads WHERE owner_id=?").bind(user.id).all<{ id: string }>()).results;
    const statements = [
      db.prepare("DELETE FROM care_messages WHERE space IN (SELECT id FROM care_spaces WHERE owner=?)").bind(user.id),
      db.prepare("DELETE FROM permission_drafts WHERE space IN (SELECT id FROM care_spaces WHERE owner=?)").bind(user.id),
      db.prepare("DELETE FROM care_audit WHERE space IN (SELECT id FROM care_spaces WHERE owner=?)").bind(user.id),
      db.prepare("DELETE FROM care_entries WHERE space IN (SELECT id FROM care_spaces WHERE owner=?)").bind(user.id),
      db.prepare("DELETE FROM care_invitations WHERE space IN (SELECT id FROM care_spaces WHERE owner=?)").bind(user.id),
      db.prepare("DELETE FROM care_members WHERE space IN (SELECT id FROM care_spaces WHERE owner=?)").bind(user.id),
      db.prepare("DELETE FROM care_spaces WHERE owner=?").bind(user.id),
      db.prepare("DELETE FROM app_states WHERE user_id=?").bind(user.id),
      db.prepare("DELETE FROM personal_audit WHERE owner_id=?").bind(user.id),
      db.prepare("DELETE FROM safety_plans WHERE user_id=?").bind(user.id),
      db.prepare("DELETE FROM sample_uploads WHERE owner_id=?").bind(user.id),
      db.prepare("DELETE FROM support_events WHERE case_id IN (SELECT id FROM support_cases WHERE owner_id=?)").bind(user.id),
      db.prepare("DELETE FROM support_cases WHERE owner_id=?").bind(user.id),
      db.prepare("DELETE FROM person_profiles WHERE user_id=?").bind(user.id),
      db.prepare("DELETE FROM team_preferences WHERE user_id=?").bind(user.id),
    ];
    await db.batch(statements);
    let filesCleaned = true;
    try {
      const bucket = env.BUCKET;
      if (!bucket) throw Error("Storage unavailable");
      await Promise.all([
        ...spaces.map(s => bucket.delete("space/"+s.id)),
        ...files.map(f => bucket.delete(`samples/${user.id}/${f.id}`)),
        bucket.delete("person/"+user.id),
      ]);
    } catch { filesCleaned = false; }
    return Response.json({ cleared: true, filesCleaned }, { headers: noStore });
  } catch { return profileJson({ error: "Reset failed. Your data may still be present; refresh and check before retrying." }, 503); }
}
