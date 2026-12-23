import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { safeAppOrigin, stripePost } from "@/lib/stripe";

export async function POST(request: Request) {
  const user = await profileIdentity();
  if (!user) return profileJson({ error: "Sign in to manage your subscription." }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  try {
    const row = await rawDb().prepare("SELECT customer_id AS customerId FROM billing_accounts WHERE user_id=?").bind(user.id).first<{ customerId: string }>();
    if (!row) return profileJson({ error: "No Stripe subscription is linked to this account yet." }, 404);
    const form = new URLSearchParams({ customer: row.customerId, return_url: `${safeAppOrigin(request)}/` });
    const session = await stripePost("billing_portal/sessions", form, crypto.randomUUID());
    if (!session.url) return profileJson({ error: "Stripe did not return a billing link." }, 502);
    return profileJson({ url: session.url });
  } catch { return profileJson({ error: "Subscription management is temporarily unavailable." }, 503); }
}
