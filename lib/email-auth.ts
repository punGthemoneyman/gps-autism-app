import { cookies } from "next/headers";
import { env } from "cloudflare:workers";
import { rawDb } from "@/lib/raw-db";

const cookieName = "gps_email_session";
const sessionSeconds = 14 * 86400;
type EmailEnv = { EMAIL_CODE_SECRET?: string; RESEND_API_KEY?: string; RESEND_FROM_EMAIL?: string };

export function emailConfigured() {
  const e = env as unknown as EmailEnv;
  return !!(e.EMAIL_CODE_SECRET && e.RESEND_API_KEY && e.RESEND_FROM_EMAIL);
}

export function emailSecret() {
  const value = (env as unknown as EmailEnv).EMAIL_CODE_SECRET;
  if (!value) throw new Error("Email authentication is not configured");
  return value;
}

export async function digest(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, "0")).join("");
}

export async function emailAccountRemoved(email: string) {
  try {
    const hash = await digest(email.trim().toLowerCase());
    return !!await rawDb().prepare("SELECT 1 FROM blocked_accounts WHERE email_hash=?").bind(hash).first();
  } catch {
    // If account status cannot be checked, fail closed for authentication.
    return true;
  }
}

export async function codeDigest(email: string, code: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(emailSecret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${email}:${code}`));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, "0")).join("");
}

export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, x => x.toString(16).padStart(2, "0")).join("");
}

export async function emailSession() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const hash = await digest(token);
  return rawDb().prepare("SELECT email,user_id AS userId FROM email_sessions WHERE token_hash=? AND expires_at>?")
    .bind(hash, Date.now()).first<{ email: string; userId: string }>();
}

export async function setEmailSession(email: string, userId: string) {
  const token = newToken();
  await rawDb().prepare("INSERT INTO email_sessions (token_hash,email,user_id,expires_at) VALUES (?,?,?,?)")
    .bind(await digest(token), email, userId, Date.now() + sessionSeconds * 1000).run();
  (await cookies()).set(cookieName, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: sessionSeconds });
}

export async function clearEmailSession() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token && /^[0-9a-f]{64}$/.test(token)) {
    await rawDb().prepare("DELETE FROM email_sessions WHERE token_hash=?").bind(await digest(token)).run();
  }
  jar.delete(cookieName);
}

export async function sendLoginCode(email: string, code: string) {
  const e = env as unknown as EmailEnv;
  if (!emailConfigured()) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: e.RESEND_FROM_EMAIL, to: [email], subject: "Your GPS Autism sign-in code", text: `Your GPS Autism sign-in code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email. Never share the code with anyone.` }),
    });
    return response.ok;
  } catch { return false; }
}

export function validReturnTo(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/";
  try {
    const url = new URL(value, "https://app.local");
    if (url.origin !== "https://app.local" || url.pathname.startsWith("/api/") || url.pathname.startsWith("/signin")) return "/";
    return url.pathname + url.search;
  } catch { return "/"; }
}
