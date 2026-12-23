import { z } from "zod";
import { codeDigest, digest, emailAccountRemoved, emailConfigured, sendLoginCode } from "@/lib/email-auth";
import { rawDb } from "@/lib/raw-db";

const schema = z.object({ email: z.string().trim().email().max(254) }).strict();
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin) return reply({ error: "Invalid origin." }, 403);
  if (!emailConfigured()) return reply({ error: "Email sign-in is not configured. Connect a mail service, a verified sender, and the server-side login-code secret." }, 503);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Enter a valid email address." }, 400);
  const email = parsed.data.email.toLowerCase();
  if (await emailAccountRemoved(email)) return reply({ error: "This account is not active in GPS Autism." }, 403);
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now(), hour = 3600000;
  const bytes = crypto.getRandomValues(new Uint32Array(1));
  const code = String(bytes[0] % 1000000).padStart(6, "0");
  try {
    const db = rawDb();
    const ipHash = await digest(ip);
    const limit = await db.prepare(`INSERT INTO email_login_rates(address_hash,window_start,count) VALUES(?,?,1)
      ON CONFLICT(address_hash) DO UPDATE SET window_start=CASE WHEN window_start<? THEN ? ELSE window_start END,
      count=CASE WHEN window_start<? THEN 1 ELSE count+1 END WHERE window_start<? OR count<30`)
      .bind(ipHash, now, now-hour, now, now-hour, now-hour).run();
    if (!limit.meta.changes) return reply({ error: "Please wait before requesting another code." }, 429);
    const saved = await db.prepare(`INSERT INTO email_login_codes(email,code_hash,expires_at,attempts,last_sent_at,window_start,sends_in_window)
      VALUES(?,?,?,0,?,?,1) ON CONFLICT(email) DO UPDATE SET code_hash=excluded.code_hash,
      expires_at=excluded.expires_at,attempts=0,last_sent_at=excluded.last_sent_at,
      window_start=CASE WHEN window_start<? THEN ? ELSE window_start END,
      sends_in_window=CASE WHEN window_start<? THEN 1 ELSE sends_in_window+1 END
      WHERE last_sent_at<? AND (window_start<? OR sends_in_window<5)`)
      .bind(email, await codeDigest(email,code), now+600000, now, now, now-hour, now, now-hour, now-60000, now-hour).run();
    if (!saved.meta.changes) return reply({ error: "Please wait before requesting another code." }, 429);
    if (!await sendLoginCode(email,code)) return reply({ error: "The email could not be sent. Please try again later." }, 503);
    return reply({ sent: true, message: "If this address can receive mail, a code is on its way." });
  } catch { return reply({ error: "Could not request a code right now." }, 503); }
}
