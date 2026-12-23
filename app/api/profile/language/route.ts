import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { appLanguageCodes } from "@/lib/app-languages";

const input = z.object({ preferredLanguage: z.enum(appLanguageCodes) }).strict();

export async function PATCH(request: Request) {
  const user = await profileIdentity();
  if (!user) return profileJson({ error: "Sign in to change app settings." }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return profileJson({ error: "Choose one of the supported app languages." }, 400);
  try {
    await rawDb().prepare(`INSERT INTO person_profiles(user_id,email,name,connection,bio,avatar_version,preferred_language) VALUES(?,?, '', '', '',0,?)
      ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,preferred_language=excluded.preferred_language`).bind(user.id, user.email, parsed.data.preferredLanguage).run();
    return profileJson({ saved: true, preferredLanguage: parsed.data.preferredLanguage });
  } catch {
    return profileJson({ error: "Could not save the language preference. Try again." }, 503);
  }
}
