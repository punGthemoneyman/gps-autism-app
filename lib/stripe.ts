import { env } from "cloudflare:workers";

type RuntimeEnv = typeof env & {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_FAMILY_PLUS_MONTHLY?: string;
  STRIPE_PRICE_FAMILY_PLUS_ANNUAL?: string;
  BILLING_ENVIRONMENT?: "test" | "live";
};
export const stripeEnv = env as RuntimeEnv;

export function billingEnvironment(): "test" | "live" {
  if (stripeEnv.BILLING_ENVIRONMENT === "test" || stripeEnv.BILLING_ENVIRONMENT === "live") return stripeEnv.BILLING_ENVIRONMENT;
  return stripeEnv.STRIPE_SECRET_KEY?.startsWith("sk_live_") ? "live" : "test";
}

export async function stripePost(path: string, form: URLSearchParams, idempotencyKey?: string) {
  const secret = stripeEnv.STRIPE_SECRET_KEY;
  if (!secret) throw new Error("STRIPE_NOT_CONFIGURED");
  if (!secret.startsWith("sk_test_")) throw new Error("STRIPE_TEST_MODE_REQUIRED");
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
    },
    body: form.toString(),
    signal: AbortSignal.timeout(12_000),
  });
  const data = await response.json() as { id?: string; url?: string; error?: { message?: string } };
  if (!response.ok) throw new Error("STRIPE_REQUEST_FAILED");
  return data;
}

export function safeAppOrigin(request: Request) {
  const url = new URL(request.url);
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") throw new Error("INVALID_ORIGIN");
  return url.origin;
}

function bytesFromHex(value: string) {
  if (!/^[0-9a-f]+$/i.test(value) || value.length % 2) return null;
  return Uint8Array.from(value.match(/.{2}/g) || [], byte => Number.parseInt(byte, 16));
}

export async function verifyStripeSignature(body: string, header: string | null, secret: string) {
  if (!header || header.length > 2048) return false;
  const values = header.split(",").map(part => part.trim().split("=", 2));
  const timestamp = values.find(([key]) => key === "t")?.[1];
  const signatures = values.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d{1,12}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 || !signatures.length) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${body}`)));
  return signatures.some(candidate => {
    const actual = bytesFromHex(candidate);
    if (!actual || actual.length !== expected.length) return false;
    let difference = 0;
    for (let index = 0; index < actual.length; index++) difference |= actual[index] ^ expected[index];
    return difference === 0;
  });
}
