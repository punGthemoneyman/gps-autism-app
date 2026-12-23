import { z } from "zod";
import { rawDb } from "@/lib/raw-db";
import { profileJson } from "@/lib/profile-access";
import { supportIdentity } from "@/lib/support-auth";
import { usStates, isUsStateCode } from "@/lib/us-states";
import { isLegalControlKey, legalControls, type LegalReviewStatus } from "@/lib/legal-readiness";

const reviewInput = z.object({
  jurisdiction: z.string().max(2),
  controlKey: z.string().max(40),
  status: z.enum(["applicable", "not-applicable", "blocked"]),
  evidenceUrl: z.string().url().max(1000).refine(value => value.startsWith("https://")),
  note: z.string().trim().min(10).max(1000),
}).strict();

function validJurisdiction(value: string) {
  return value === "US" || isUsStateCode(value);
}

export async function GET() {
  const actor = await supportIdentity();
  if (!actor) return profileJson({ error: "Sign in required." }, 401);
  if (!actor.staff) return profileJson({ error: "Designer access required." }, 403);
  try {
    const result = await rawDb().prepare("SELECT jurisdiction,control_key AS controlKey,status,evidence_url AS evidenceUrl,note,created_at AS reviewedAt FROM legal_readiness_reviews ORDER BY created_at DESC").all<{
      jurisdiction: string; controlKey: string; status: LegalReviewStatus; evidenceUrl: string; note: string; reviewedAt: number;
    }>();
    const latest = new Map<string, (typeof result.results)[number]>();
    for (const row of result.results || []) {
      const key = `${row.jurisdiction}:${row.controlKey}`;
      if (!latest.has(key)) latest.set(key, row);
    }
    const states = usStates.map(([code, name]) => ({ code, name }));
    return profileJson({ controls: legalControls, states, reviews: [...latest.values()] });
  } catch {
    return profileJson({ error: "Legal readiness records are temporarily unavailable." }, 503);
  }
}

export async function PUT(request: Request) {
  const actor = await supportIdentity();
  if (!actor) return profileJson({ error: "Sign in required." }, 401);
  if (!actor.staff) return profileJson({ error: "Designer access required." }, 403);
  if (request.headers.get("origin") !== new URL(request.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  const parsed = reviewInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !validJurisdiction(parsed.data?.jurisdiction || "") || !isLegalControlKey(parsed.data?.controlKey || "")) {
    return profileJson({ error: "Choose a valid jurisdiction and review area, with a source URL and review note." }, 400);
  }
  const { jurisdiction, controlKey, status, evidenceUrl, note } = parsed.data;
  try {
    const db = rawDb();
    await db.prepare("INSERT INTO legal_readiness_reviews(id,jurisdiction,control_key,status,evidence_url,note,actor_id,created_at) VALUES(?,?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(), jurisdiction, controlKey, status, evidenceUrl, note, actor.id, Date.now()).run();
    return profileJson({ saved: true });
  } catch {
    return profileJson({ error: "Legal review could not be saved." }, 503);
  }
}
