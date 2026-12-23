import { profileIdentity } from "@/lib/profile-access";
import { rawDb } from "@/lib/raw-db";
import { validGrantSql } from "@/lib/care-policy";
import { env } from "cloudflare:workers";
import { z } from "zod";

const uuid = z.string().uuid();
const clinical = ["Therapist", "ABA provider", "Speech therapist", "Occupational therapist", "Physical therapist", "Doctor / healthcare provider", "Nurse", "Counselor"];
const input = z.object({
  space: uuid,
  guestEmail: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  title: z.string().trim().min(1).max(100),
  startsAt: z.number().int().refine((value) => value > Date.now() + 5 * 60_000 && value < Date.now() + 180 * 24 * 60 * 60_000),
  durationMinutes: z.union([z.literal(15), z.literal(30), z.literal(45), z.literal(60)]),
});
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function participant(space: string, email: string, userId: string) {
  const db = rawDb();
  const owner = await db.prepare("SELECT owner,owner_email FROM care_spaces WHERE id=? AND (owner=? OR lower(owner_email)=?)").bind(space, userId, email).first<{ owner: string; owner_email: string | null }>();
  if (owner) return { email: (owner.owner_email || email).toLowerCase(), role: "Owner", scope: "All" };
  return await db.prepare(`SELECT email,role,scope FROM care_members WHERE space=? AND email=? AND active=1 AND ${validGrantSql()}`).bind(space, email).first<{ email: string; role: string; scope: string }>();
}

function isFamily(person: { role: string; scope: string }) { return person.role === "Owner" || (person.role === "Parent / guardian" && person.scope === "All"); }
function isProvider(person: { role: string }) { return clinical.includes(person.role); }

export async function GET(request: Request) {
  const user = await profileIdentity();
  if (!user) return json({ error: "Sign in required" }, 401);
  const space = new URL(request.url).searchParams.get("space");
  if (!space || !uuid.safeParse(space).success) return json({ error: "Choose a workspace" }, 400);
  try {
    if(await rawDb().prepare("SELECT 1 FROM care_spaces WHERE id=? AND type='Organization'").bind(space).first())return json({error:"Organization meetings are disabled until meetings can be linked to an individually assigned person."},403);
    if(await rawDb().prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(space,user.email).first())return json({error:"Meetings are not available through a patient handoff yet because meeting invitations are not linked to a single patient."},403);
    const self = await participant(space, user.email, user.id);
    if (!self) return json({ error: "Workspace access denied" }, 403);
    const results = await rawDb().prepare("SELECT id,space,host_email,guest_email,title,starts_at,duration_minutes,status FROM video_meetings WHERE space=? AND (host_email=? OR guest_email=?) ORDER BY starts_at DESC LIMIT 100").bind(space, user.email, user.email).all();
    return json({ meetings: results.results, videoConfigured: Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET) });
  } catch { return json({ error: "Meetings are unavailable right now." }, 503); }
}

export async function POST(request: Request) {
  const user = await profileIdentity();
  if (!user) return json({ error: "Sign in required" }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Invalid origin" }, 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Check the meeting title, participant, and time." }, 400);
  try {
    const data = parsed.data;
    if(await rawDb().prepare("SELECT 1 FROM care_spaces WHERE id=? AND type='Organization'").bind(data.space).first())return json({error:"Organization meetings are disabled until meetings can be linked to an individually assigned person."},403);
    if(await rawDb().prepare("SELECT 1 FROM care_profile_access WHERE space=? AND lower(email)=lower(?) LIMIT 1").bind(data.space,user.email).first())return json({error:"Meetings are not available through a patient handoff yet because meeting invitations are not linked to a single patient."},403);
    const host = await participant(data.space, user.email, user.id);
    if (!host || (!isFamily(host) && !isProvider(host))) return json({ error: "Only a parent or healthcare provider can schedule a meeting." }, 403);
    if (data.guestEmail === user.email) return json({ error: "Choose another care-team participant." }, 400);
    const guest = await participant(data.space, data.guestEmail, "");
    if (!guest || !((isFamily(host) && isProvider(guest)) || (isProvider(host) && isFamily(guest)))) return json({ error: "Meetings can be scheduled between a parent or guardian and an active healthcare provider." }, 400);
    const id = crypto.randomUUID();
    await rawDb().prepare("INSERT INTO video_meetings (id,space,host_email,guest_email,title,starts_at,duration_minutes,status,created_at) VALUES (?,?,?,?,?,?,?,'scheduled',?)")
      .bind(id, data.space, user.email, guest.email, data.title, data.startsAt, data.durationMinutes, Date.now()).run();
    return json({ id, saved: true }, 201);
  } catch { return json({ error: "The meeting was not saved. Please retry." }, 503); }
}

export async function PATCH(request: Request) {
  const user = await profileIdentity();
  if (!user) return json({ error: "Sign in required" }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "Invalid origin" }, 403);
  const parsed = z.object({ id: uuid, action: z.literal("cancel") }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid meeting update." }, 400);
  try {
    const changed = await rawDb().prepare("UPDATE video_meetings SET status='cancelled' WHERE id=? AND status='scheduled' AND (host_email=? OR guest_email=?)")
      .bind(parsed.data.id, user.email, user.email).run();
    if (!changed.meta.changes) return json({ error: "This meeting cannot be cancelled." }, 404);
    return json({ saved: true });
  } catch { return json({ error: "The meeting was not updated." }, 503); }
}
