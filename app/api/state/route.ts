import { profileIdentity } from "@/lib/profile-access";
import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { developmentalConditionIds } from "@/lib/developmental-conditions";

const short = z.string().max(250);
const itemId = z.number().int().nonnegative();
const diagnosis = z.enum(developmentalConditionIds);
const stateSchema = z.object({
  childName: short, monthlyIncome: short, address: short, pilotAcknowledged: z.literal(true), diagnoses: z.array(diagnosis).max(10).optional(), exploringConditions: z.array(diagnosis).max(10).optional(),
  roadmap: z.object({age:z.enum(["under3","preschool","school"]),diagnosis:z.enum(["exploring","diagnosed"]),school:z.boolean(),coverage:z.enum(["unsure","insured"])}).strict().optional(),
  tasks: z.array(z.object({ id: itemId, title: z.string().min(1).max(500), due: short, category: short, done: z.boolean() }).strict()).max(500),
  tickets: z.array(z.object({ id: itemId, subject: z.string().max(2000), lane: z.enum(["Technical", "Family navigation"]), status: short }).strict()).max(500),
  changes: z.array(z.object({ id: itemId, field: short, before: short, after: short, date: short, status: short }).strict()).max(500),
  documents: z.array(z.object({ id: itemId, name: short, type: short, status: short }).strict()).max(500),
  readiness: z.record(z.string().max(50), z.object({ stage: short, documents: z.record(z.string().max(250), z.enum(["have", "need", "ask"])), matches: z.record(z.string().max(250),z.object({fileId:z.string().uuid(),filename:short,evidence:z.string().min(5).max(200),confirmedAt:z.string().datetime()}).strict()).optional() }).strict()).optional(),
}).strict();
const payloadSchema = z.object({ state: stateSchema, version: z.number().int().nonnegative() }).strict();
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const user = await profileIdentity();
  if (!user) return reply({ error: "Sign in required" }, 401);
  const id=user.id;
  try {
    const row = await rawDb().prepare("SELECT state_json, updated_at FROM app_states WHERE user_id = ?").bind(id).first<{ state_json: string; updated_at: number }>();
    const state = row ? JSON.parse(row.state_json) : null;
    if(state?.readiness){
      const owned = await rawDb().prepare("SELECT id FROM sample_uploads WHERE owner_id=?").bind(id).all<{id:string}>();
      const ids = new Set(owned.results.map(x=>x.id));
      for(const entry of Object.values(state.readiness) as Array<{documents:Record<string,string>;matches?:Record<string,{fileId:string}>}>){
        for(const [name,match] of Object.entries(entry.matches||{})) if(!ids.has(match.fileId)){delete entry.matches![name];entry.documents[name]="need";}
      }
    }
    return reply({ state, version: row?.updated_at ?? 0, email: user.email });
  } catch { return reply({ error: "Your profile could not be loaded. Please retry." }, 503); }
}

export async function PUT(request: Request) {
  const user=await profileIdentity();
  if (!user) return reply({ error: "Sign in required" }, 401);
  const id=user.id;
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply({ error: "Invalid request origin" }, 403);
  let parsed;
  try {
    const body = await request.text();
    if (body.length > 500000) return reply({ error: "Profile is too large" }, 413);
    parsed = payloadSchema.safeParse(JSON.parse(body));
  } catch { return reply({ error: "Invalid profile data" }, 400); }
  if (!parsed.success) return reply({ error: "Check profile fields and task lengths before saving." }, 400);
  const { state, version } = parsed.data;
  const matchingIds = [...new Set(Object.values(state.readiness||{}).flatMap(entry=>Object.values(entry.matches||{}).map(m=>m.fileId)))];
  if(matchingIds.length>100)return reply({error:"Too many linked sample files."},400);
  const nextVersion = Math.max(Date.now(), version + 1);
  try {
    const previous=await rawDb().prepare("SELECT state_json FROM app_states WHERE user_id=?").bind(id).first<{state_json:string}>();
    let old:Record<string,unknown>={};try{old=previous?JSON.parse(previous.state_json):{}}catch{}
    const corrected=(["childName","monthlyIncome","address"] as const).filter(field=>previous&&old[field]!==state[field]);
    if(matchingIds.length){
      const owned=await rawDb().prepare("SELECT id FROM sample_uploads WHERE owner_id=?").bind(id).all<{id:string}>();
      const ids=new Set(owned.results.map(row=>row.id));
      if(matchingIds.some(fileId=>!ids.has(fileId)))return reply({error:"A linked sample file is missing or belongs to another account. Remove that match and retry."},400);
    }
    const db=rawDb();
    const [result] = await db.batch([db.prepare(`INSERT INTO app_states (user_id, state_json, updated_at)
      SELECT ?, ?, ? WHERE ? = 0 OR EXISTS (SELECT 1 FROM app_states WHERE user_id = ?)
      ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at
      WHERE app_states.updated_at = ?`).bind(id, JSON.stringify(state), nextVersion, version, id, version),
      db.prepare(`INSERT INTO personal_audit(id,owner_id,actor_id,action,subject_id,created_at)
        SELECT ?,?,?,?,NULL,? FROM app_states WHERE user_id=? AND updated_at=? AND changes()>0`).bind(crypto.randomUUID(),id,id,corrected.length?"Saved profile correction: "+corrected.join(", "):"Saved personal profile and tasks",Date.now(),id,nextVersion)]);
    if (!result.meta.changes) return reply({ error: "Another tab saved a newer profile. Reload to view it before editing again. Your unsaved changes are still on this page." }, 409);
    return reply({ saved: true, version: nextVersion });
  } catch { return reply({ error: "Changes could not be saved. Keep this page open and try again." }, 503); }
}
