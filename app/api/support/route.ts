import { z } from "zod";
import { supportIdentity } from "@/lib/support-auth";
import { rawDb } from "@/lib/raw-db";
const create = z.object({ subject: z.string().trim().min(3).max(2000), lane: z.enum(["Technical", "Family navigation"]) }).strict();
const update = z.object({ id: z.string().uuid(), status: z.enum(["New", "In progress", "Waiting on family", "Resolved"]), message: z.string().trim().min(1).max(2000) }).strict();
export async function GET() {
  const user = await supportIdentity();
  if (!user) return Response.json({ error: "Sign in required" }, { status: 401 });
  try {
    const db = rawDb();
    const cases = user.staff ? await db.prepare("SELECT * FROM support_cases ORDER BY updated_at DESC LIMIT 200").all() : await db.prepare("SELECT * FROM support_cases WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 200").bind(user.id).all();
    const events = user.staff ? await db.prepare("SELECT * FROM support_events ORDER BY created_at DESC LIMIT 500").all() : await db.prepare("SELECT e.* FROM support_events e JOIN support_cases c ON c.id=e.case_id WHERE c.owner_id=? ORDER BY e.created_at DESC LIMIT 500").bind(user.id).all();
    return Response.json({ cases: cases.results, events: events.results, staff: user.staff, checkedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Support records unavailable. Please retry." }, { status: 503 }); }
}
export async function POST(request: Request) {
  const user = await supportIdentity();
  if (!user) return Response.json({ error: "Sign in required" }, { status: 401 });
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const data = create.safeParse(await request.json());
    if (!data.success) return Response.json({ error: "Enter a subject (3–2000 characters) and valid support lane." }, { status: 400 });
    const id = crypto.randomUUID(), now = Date.now(), db = rawDb();
    await db.batch([
      db.prepare("INSERT INTO support_cases (id,owner_id,subject,lane,status,updated_at,created_at) VALUES (?,?,?,?,?,?,?)").bind(id,user.id,data.data.subject,data.data.lane,"New",now,now),
      db.prepare("INSERT INTO support_events (id,case_id,actor_id,message,created_at) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),id,user.id,"Request created",now)
    ]);
    return Response.json({ id }, { status: 201 });
  } catch { return Response.json({ error: "Request was not saved. Please retry." }, { status: 503 }); }
}
export async function PATCH(request: Request) {
  const user = await supportIdentity();
  if (!user?.staff) return Response.json({ error: "Staff access required" }, { status: 403 });
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const data = update.safeParse(await request.json());
    if (!data.success) return Response.json({ error: "Valid case, status and update message required." }, { status: 400 });
    const db = rawDb(), now = Date.now(), d = data.data;
    if (!await db.prepare("SELECT id FROM support_cases WHERE id=?").bind(d.id).first()) return Response.json({ error: "Case not found" }, { status: 404 });
    await db.batch([
      db.prepare("UPDATE support_cases SET status=?,updated_at=? WHERE id=?").bind(d.status,now,d.id),
      db.prepare("INSERT INTO support_events (id,case_id,actor_id,message,created_at) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),d.id,user.id,d.status+": "+d.message,now)
    ]);
    return Response.json({ saved: true });
  } catch { return Response.json({ error: "Update was not saved. Please retry." }, { status: 503 }); }
}
