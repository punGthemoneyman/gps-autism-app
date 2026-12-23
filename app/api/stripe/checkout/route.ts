import { z } from "zod";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { safeAppOrigin, stripeEnv, stripePost } from "@/lib/stripe";

const schema = z.object({ interval: z.enum(["month", "year"]) }).strict();
export async function POST(request: Request) {
  const user = await profileIdentity();
  if (!user) return profileJson({ error: "Sign in before starting a subscription." }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return profileJson({ error: "Choose a monthly or annual Family Plus plan." }, 400);
  const price = parsed.data.interval === "month" ? stripeEnv.STRIPE_PRICE_FAMILY_PLUS_MONTHLY : stripeEnv.STRIPE_PRICE_FAMILY_PLUS_ANNUAL;
  if (!stripeEnv.STRIPE_SECRET_KEY || !price) return profileJson({ error: "Stripe is not configured. Add the Stripe secret and the matching Family Plus price ID first." }, 503);
  if (!stripeEnv.STRIPE_SECRET_KEY.startsWith("sk_test_")) return profileJson({ error: "This beta only supports Stripe test mode; live charges are disabled." }, 503);
  if (!/^price_[A-Za-z0-9]+$/.test(price)) return profileJson({ error: "The configured Stripe price is invalid." }, 503);
  try {
    const origin = safeAppOrigin(request);
    const form = new URLSearchParams({
      mode: "subscription",
      "line_items[0][price]": price,
      "line_items[0][quantity]": "1",
      "client_reference_id": user.id,
      "customer_email": user.email,
      "success_url": `${origin}/?billing=success`,
      "cancel_url": `${origin}/?billing=cancelled`,
      "allow_promotion_codes": "true",
      "subscription_data[metadata][gps_user_id]": user.id,
      "subscription_data[metadata][gps_user_email]": user.email,
      "subscription_data[metadata][plan_key]": "family_plus",
      "metadata[gps_user_id]": user.id,
      "metadata[gps_user_email]": user.email,
      "metadata[plan_key]": "family_plus",
      "metadata[family_plan_interval]": parsed.data.interval,
    });
    const session = await stripePost("checkout/sessions", form, crypto.randomUUID());
    if (!session.url) return profileJson({ error: "Stripe did not return a checkout link." }, 502);
    return profileJson({ url: session.url });
  } catch (error) {
    const message = error instanceof Error && error.message === "STRIPE_NOT_CONFIGURED" ? "Stripe is not configured yet." : "Could not start secure checkout. Please retry.";
    return profileJson({ error: message }, 503);
  }
}
