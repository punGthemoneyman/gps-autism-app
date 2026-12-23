import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { appLanguageCodes } from "@/lib/app-languages";

const input = z.object({
  name: z.string().trim().min(1).max(80),
  connection: z.string().trim().max(100),
  bio: z.string().trim().max(500),
  preferredLanguage: z.enum(appLanguageCodes),
}).strict();

export async function GET() {
  const u = await profileIdentity();
  if (!u) return profileJson({ error: "Sign in to edit your profile." }, 401);
  try {
    const profile = await rawDb().prepare("SELECT name,connection,bio,avatar_version AS avatarVersion,preferred_language AS preferredLanguage FROM person_profiles WHERE user_id=?").bind(u.id).first();
    return profileJson({ profile: profile ?? { name: "", connection: "", bio: "", avatarVersion: 0, preferredLanguage: null }, email: u.email });
  } catch { return profileJson({ error: "Profile unavailable. Please retry." }, 503); }
}

export async function PUT(req: Request) {
  const u = await profileIdentity();
  if (!u) return profileJson({ error: "Sign in to edit your profile." }, 401);
  if (req.headers.get("origin") !== new URL(req.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  let parsed;
  try {
    const raw = await req.text();
    if (raw.length > 1500) return profileJson({ error: "Profile is too long." }, 413);
    parsed = input.safeParse(JSON.parse(raw));
  } catch { return profileJson({ error: "Invalid profile." }, 400); }
  if (!parsed.success) return profileJson({ error: "Enter a name (80 characters max), connection (100), and bio (500)." }, 400);
  const { name, connection, bio, preferredLanguage } = parsed.data;
  try {
    await rawDb().prepare(`INSERT INTO person_profiles (user_id,email,name,connection,bio,avatar_version,preferred_language) VALUES (?,?,?,?,?,0,?)
      ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,name=excluded.name,connection=excluded.connection,bio=excluded.bio,preferred_language=excluded.preferred_language`).bind(u.id,u.email,name,connection,bio,preferredLanguage).run();
    return profileJson({ saved: true });
  } catch { return profileJson({ error: "Unable to save your profile. Try again." }, 503); }
}
