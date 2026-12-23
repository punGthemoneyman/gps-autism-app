import { rawDb } from "@/lib/raw-db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await rawDb().prepare("SELECT 1 AS ok").first();
    return Response.json({ status: "ok", database: "ok", checkedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "degraded", database: "unavailable", checkedAt: new Date().toISOString() }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
