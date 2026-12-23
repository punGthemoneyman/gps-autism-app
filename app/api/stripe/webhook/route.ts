import { env } from "cloudflare:workers";
import { rawDb } from "@/lib/raw-db";
import { verifyStripeSignature } from "@/lib/stripe";
import { stripeStatusToNormalized } from "@/lib/billing-entitlements";

type StripeObject = {
  id?: string; customer?: string | { id?: string } | null; subscription?: string | { id?: string } | null;
  client_reference_id?: string | null; customer_email?: string | null; customer_details?: { email?: string | null };
  status?: string; current_period_end?: number; cancel_at_period_end?: boolean; mode?: string; metadata?: Record<string, string>;
  items?: { data?: Array<{ price?: { id?: string } }> };
};
type StripeEvent = { id?: string; type?: string; livemode?: boolean; data?: { object?: StripeObject } };
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
function idOf(value: StripeObject["customer"] | StripeObject["subscription"]) { return typeof value === "string" ? value : value?.id ?? null; }
function familyPlusPlan(priceId: string | null, checkoutObject: StripeObject) {
  const config = env as typeof env & { STRIPE_PRICE_FAMILY_PLUS_MONTHLY?: string; STRIPE_PRICE_FAMILY_PLUS_ANNUAL?: string };
  if (priceId && [config.STRIPE_PRICE_FAMILY_PLUS_MONTHLY, config.STRIPE_PRICE_FAMILY_PLUS_ANNUAL].includes(priceId)) return "family_plus";
  if (checkoutObject.metadata?.family_plan_interval === "month" || checkoutObject.metadata?.family_plan_interval === "year") return "family_plus";
  return "unmapped";
}

export async function POST(request: Request) {
  const webhookSecret = (env as typeof env & { STRIPE_WEBHOOK_SECRET?: string }).STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) return reply({ error: "Stripe webhook secret is not configured." }, 503);
  const raw = await request.text();
  if (raw.length > 1_000_000) return reply({ error: "Webhook body too large." }, 413);
  if (!await verifyStripeSignature(raw, request.headers.get("stripe-signature"), webhookSecret)) return reply({ error: "Invalid Stripe signature." }, 400);
  let event: StripeEvent;
  try { event = JSON.parse(raw) as StripeEvent; } catch { return reply({ error: "Invalid event body." }, 400); }
  if (!event.id || !event.type || !event.data?.object) return reply({ error: "Incomplete event." }, 400);
  const object = event.data.object;
  const isCheckout = event.type === "checkout.session.completed";
  const isSubscription = event.type.startsWith("customer.subscription.");
  if (isCheckout && object.mode !== "subscription") return reply({ received: true });
  try {
    const db = rawDb();
    const receivedAt = Date.now();
    const statements = [
      db.prepare("INSERT OR IGNORE INTO stripe_events(id,received_at) VALUES(?,?)").bind(event.id, receivedAt),
      db.prepare("INSERT OR IGNORE INTO billing_provider_events(id,provider,event_id,received_at) VALUES(?,?,?,?)")
        .bind(`stripe:${event.id}`, "stripe", event.id, receivedAt),
    ];
    if (isCheckout || isSubscription) {
      const customerId = idOf(object.customer);
      const subscriptionId = isCheckout ? idOf(object.subscription) : object.id ?? null;
      const userId = object.metadata?.gps_user_id || object.client_reference_id || null;
      const email = (object.metadata?.gps_user_email || object.customer_details?.email || object.customer_email || "").toLowerCase();
      let prior: { userId: string; email: string; status: string } | null = null;
      if (customerId && !userId) prior = await db.prepare("SELECT user_id AS userId,email,status FROM billing_accounts WHERE customer_id=?").bind(customerId).first<{ userId: string; email: string; status: string }>();
      if (customerId && !userId && !prior) prior = await db.prepare("SELECT user_id AS userId, '' AS email, status FROM billing_subscriptions WHERE provider=? AND provider_customer_id=? ORDER BY updated_at DESC LIMIT 1").bind("stripe", customerId).first<{ userId: string; email: string; status: string }>();
      const resolvedUser = userId || prior?.userId;
      const resolvedEmail = email || prior?.email;
      if (!customerId || !resolvedUser || !resolvedEmail) return reply({ error: "The Stripe customer could not be matched to a GPS account." }, 503);
      const priceId = object.items?.data?.[0]?.price?.id ?? null;
      // Checkout completion alone does not prove a subscription payment is
      // active; only the signed subscription lifecycle event can grant access.
      const status = isCheckout ? "pending" : stripeStatusToNormalized(object.status);
      const periodEnd = object.current_period_end ?? null;
      statements.push(db.prepare(`INSERT INTO billing_accounts(user_id,email,customer_id,subscription_id,status,price_id,current_period_end,updated_at)
        VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,customer_id=excluded.customer_id,
        subscription_id=excluded.subscription_id,status=excluded.status,price_id=excluded.price_id,
        current_period_end=excluded.current_period_end,updated_at=excluded.updated_at`)
        .bind(resolvedUser, resolvedEmail, customerId, subscriptionId, status, priceId, periodEnd, receivedAt));
      if (subscriptionId) {
        const planKey = familyPlusPlan(priceId, object);
        const normalizedEnvironment = event.livemode ? "live" : "test";
        const normalizedStatus = isCheckout ? "pending" : status;
        statements.push(db.prepare(`INSERT INTO billing_subscriptions(
          id,user_id,provider,provider_subscription_id,provider_customer_id,plan_key,status,environment,
          current_period_end,cancel_at_period_end,verified_at,updated_at,last_event_id
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(provider,provider_subscription_id) DO UPDATE SET
          user_id=excluded.user_id,provider_customer_id=excluded.provider_customer_id,plan_key=excluded.plan_key,
          status=excluded.status,environment=excluded.environment,current_period_end=excluded.current_period_end,
          cancel_at_period_end=excluded.cancel_at_period_end,verified_at=excluded.verified_at,
          updated_at=excluded.updated_at,last_event_id=excluded.last_event_id`)
          .bind(`stripe:${subscriptionId}`, resolvedUser, "stripe", subscriptionId, customerId, planKey,
            normalizedStatus, normalizedEnvironment, periodEnd === null ? null : periodEnd * 1000,
            object.cancel_at_period_end ? 1 : 0, receivedAt, receivedAt, event.id));
      }
    }
    await db.batch(statements);
    return reply({ received: true });
  } catch { return reply({ error: "Webhook processing failed; Stripe may retry this event." }, 503); }
}
