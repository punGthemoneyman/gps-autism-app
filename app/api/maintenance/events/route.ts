import { z } from "zod";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { recordMaintenanceIncident } from "@/lib/maintenance-events";

const input = z.object({ code: z.enum(["ask-gps-unavailable", "app-render-error", "provider-search-error", "translation-unavailable"] ) }).strict();
const summaries = {
  "ask-gps-unavailable": "Ask GPS encountered a temporary service failure. User content was not recorded.",
  "app-render-error": "The app reported a page error. User content was not recorded.",
  "provider-search-error": "Live provider search reported a service error. Search terms and user location were not recorded.",
  "translation-unavailable": "Interface translation reported a service error. User content was not recorded.",
} as const;

export async function POST(request: Request) {
  const user = await profileIdentity();
  if (!user) return profileJson({ error: "Sign in required." }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return profileJson({ error: "Invalid maintenance event." }, 400);
  try {
    const result=await recordMaintenanceIncident(parsed.data.code,parsed.data.code==="app-render-error"?"high":"warning",summaries[parsed.data.code],request.url);
    return profileJson(result);
  } catch { return profileJson({ error: "Maintenance event could not be recorded." }, 503); }
}
