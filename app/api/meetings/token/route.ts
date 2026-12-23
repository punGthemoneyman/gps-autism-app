import { profileIdentity } from "@/lib/profile-access";
import { rawDb } from "@/lib/raw-db";
import { AccessToken } from "livekit-server-sdk";
import { env } from "cloudflare:workers";
import { validGrantSql } from "@/lib/care-policy";
import { z } from "zod";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  const user = await profileIdentity();
  if (!user) return json({ error: "Sign in required" }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Invalid origin" }, 403);
  const parsed = z.object({ meetingId: z.string().uuid() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid meeting" }, 400);
  if (!env.LIVEKIT_URL || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) return json({ error: "Video calling is not connected yet. Please contact the app administrator." }, 503);
  try {
    const meeting = await rawDb().prepare("SELECT id,host_email,guest_email,starts_at,duration_minutes,status FROM video_meetings WHERE id=? AND (host_email=? OR guest_email=?)")
      .bind(parsed.data.meetingId, user.email, user.email).first<{ id: string; host_email: string; guest_email: string; starts_at: number; duration_minutes: number; status: string }>();
    if (!meeting || meeting.status !== "scheduled") return json({ error: "This meeting is no longer available." }, 404);
    const currentAccess = await rawDb().prepare(`SELECT 1 AS allowed FROM care_spaces s WHERE s.id=(SELECT space FROM video_meetings WHERE id=?) AND (s.owner=? OR lower(s.owner_email)=? OR EXISTS (SELECT 1 FROM care_members m WHERE m.space=s.id AND m.email=? AND m.active=1 AND ${validGrantSql("m")}))`)
      .bind(meeting.id, user.id, user.email, user.email).first();
    if (!currentAccess) return json({ error: "Your access to this workspace has ended." }, 403);
    const now = Date.now(), start = meeting.starts_at, end = start + meeting.duration_minutes * 60_000;
    if (now < start - 15 * 60_000 || now > end + 15 * 60_000) return json({ error: "The video room opens 15 minutes before the meeting and closes after its scheduled end." }, 403);
    const token = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, { identity: user.email, name: user.email, ttl: "60m" });
    token.addGrant({ roomJoin: true, room: `gps-${meeting.id}`, canPublish: true, canSubscribe: true, canPublishData: false });
    return json({ serverUrl: env.LIVEKIT_URL, token: await token.toJwt() });
  } catch { return json({ error: "Unable to join this video meeting. Please retry." }, 503); }
}
