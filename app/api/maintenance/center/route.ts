import { z } from "zod";
import { env } from "cloudflare:workers";
import { rawDb } from "@/lib/raw-db";
import { supportIdentity } from "@/lib/support-auth";
import { profileJson } from "@/lib/profile-access";
import { usStates } from "@/lib/us-states";
import { recordMaintenanceIncident } from "@/lib/maintenance-events";

const actionInput = z.object({ action: z.literal("acknowledge"), id: z.string().uuid() }).strict();
const liveAiConfigured = () => !!(env as typeof env & { OPENAI_API_KEY?: string }).OPENAI_API_KEY;

export async function GET() {
  const actor = await supportIdentity();
  if (!actor) return profileJson({ error: "Sign in required." }, 401);
  if (!actor.staff) return profileJson({ error: "Designer access required." }, 403);
  try {
    const events = await rawDb().prepare("SELECT id,code,severity,status,summary,created_at AS createdAt,resolved_at AS resolvedAt FROM maintenance_events ORDER BY created_at DESC LIMIT 100").all();
    const database = await rawDb().prepare("SELECT 1 AS ok").first();
    const bindings=env as typeof env & {RESEND_API_KEY?:string;RESEND_FROM_EMAIL?:string};
    return profileJson({ events: events.results, status: database ? "ok" : "degraded", stateCoverage: usStates.length, liveAi: liveAiConfigured() ? "configured" : "demo-only", emailAlerts: bindings.RESEND_API_KEY&&bindings.RESEND_FROM_EMAIL ? "configured" : "not-configured", checkedAt: new Date().toISOString() });
  } catch { return profileJson({ error: "Maintenance center is temporarily unavailable." }, 503); }
}

export async function POST(request: Request) {
  const actor = await supportIdentity();
  if (!actor) return profileJson({ error: "Sign in required." }, 401);
  if (!actor.staff) return profileJson({ error: "Designer access required." }, 403);
  if (request.headers.get("origin") !== new URL(request.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  const parsed = actionInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return profileJson({ error: "Invalid maintenance action." }, 400);
  try {
    const result = await rawDb().prepare("UPDATE maintenance_events SET status='acknowledged',resolved_at=? WHERE id=? AND status='open'").bind(Date.now(), parsed.data.id).run();
    return result.meta.changes ? profileJson({ saved: true }) : profileJson({ error: "Open maintenance event not found." }, 404);
  } catch { return profileJson({ error: "Maintenance event could not be updated." }, 503); }
}

export async function PUT(request: Request) {
  const actor = await supportIdentity();
  if (!actor) return profileJson({ error: "Sign in required." }, 401);
  if (!actor.staff) return profileJson({ error: "Designer access required." }, 403);
  if (request.headers.get("origin") !== new URL(request.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 8_000);
  const checkedAt = new Date().toISOString();
  try {
    const checks = await Promise.all([
      fetch(new URL("/api/health", request.url), { cache: "no-store", signal: controller.signal }).then(response => ({ name: "GPS Autism and database", ok: response.ok, detail: response.ok ? "Health endpoint passed." : `Health endpoint returned ${response.status}.` })).catch(() => ({ name: "GPS Autism and database", ok: false, detail: "Health endpoint could not be reached." })),
      fetch("https://npiregistry.cms.hhs.gov/api/?version=2.1&postal_code=85001&state=AZ&limit=1", { cache: "no-store", signal: controller.signal }).then(response => ({ name: "Live CMS provider registry", ok: response.ok, detail: response.ok ? "CMS NPI API responded." : `CMS NPI API returned ${response.status}.` })).catch(() => ({ name: "Live CMS provider registry", ok: false, detail: "CMS NPI API could not be reached." })),
    ]);
    let aiCheck={name:"Ask GPS live response",ok:true,detail:liveAiConfigured()?"Live synthetic response not checked in this quick run.":"Demo-only: API credentials are not connected."};
    if(liveAiConfigured()){
      try{
        const bindings=env as typeof env & {OPENAI_API_KEY?:string};
        const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:`Bearer ${bindings.OPENAI_API_KEY}`,"Content-Type":"application/json"},signal:AbortSignal.timeout(6_000),body:JSON.stringify({model:"gpt-6-luna",instructions:"GPS Autism synthetic health check. Return only the word OK. This is not a user request. Do not provide health guidance.",input:"OK",max_output_tokens:10,store:false})});
        const data=await response.json() as {output?:Array<{type?:string;content?:Array<{type?:string;text?:string}>}>};
        const answer=data.output?.flatMap(item=>item.type==="message"?(item.content||[]).filter(part=>part.type==="output_text").map(part=>part.text||""):[]).join("").trim();
        aiCheck={name:"Ask GPS live response",ok:response.ok&&!!answer,detail:response.ok&&answer?"Synthetic non-user prompt received a response.":`Synthetic Ask GPS probe failed (${response.status}).`};
      }catch{aiCheck={name:"Ask GPS live response",ok:false,detail:"Synthetic Ask GPS probe timed out or could not connect."};}
    }
    const checksPassed = checks.every(check => check.ok) && usStates.length === 51 && aiCheck.ok;
    const db = rawDb(), now = Date.now(), code = checksPassed ? "maintenance-check-passed" : "maintenance-check-failed";
    const summary = checksPassed ? "Manual maintenance check passed: app/database, CMS NPI, Ask GPS status, and 51 state/DC entries." : `Manual maintenance check found an issue: ${[...checks.filter(check => !check.ok).map(check => check.name),...(usStates.length!==51?["state/DC coverage"]:[]),...(!aiCheck.ok?[aiCheck.name]:[])].join(", ")}.`;
    await db.prepare("INSERT INTO maintenance_events(id,code,severity,status,summary,created_at,resolved_at) VALUES(?,?,?, ?,?, ?,?)")
      .bind(crypto.randomUUID(), code, checksPassed ? "info" : "high", checksPassed ? "acknowledged" : "open", summary, now, checksPassed ? now : null).run();
    if(!checksPassed) await recordMaintenanceIncident(!aiCheck.ok?"live-ai-unavailable":"maintenance-check-failed","high",summary,request.url);
    return profileJson({ checks: [...checks, { name: "Nationwide state selector", ok: usStates.length === 51, detail: `${usStates.length} states and D.C. configured.` }, aiCheck], checkedAt });
  } catch { return profileJson({ error: "Maintenance check could not complete. Try again." }, 503); }
  finally { clearTimeout(timer); }
}
