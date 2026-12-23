import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { hasPlanEntitlement, type BillingProvider, type BillingEnvironment, type NormalizedSubscriptionStatus } from "@/lib/billing-entitlements";
import { billingEnvironment, stripeEnv } from "@/lib/stripe";

export async function GET() {
  const user = await profileIdentity();
  if (!user) return profileJson({ error: "Sign in to view subscription status." }, 401);
  try {
    const db = rawDb();
    const environment = billingEnvironment();
    const [legacyStripeAccount, providerRows] = await Promise.all([
      db.prepare("SELECT status,price_id AS priceId,current_period_end AS currentPeriodEnd FROM billing_accounts WHERE user_id=?").bind(user.id).first<{ status: string; priceId: string | null; currentPeriodEnd: number | null }>(),
      db.prepare("SELECT provider,plan_key AS planKey,status,environment,current_period_end AS currentPeriodEnd FROM billing_subscriptions WHERE user_id=?").bind(user.id).all<{ provider: BillingProvider; planKey: string; status: NormalizedSubscriptionStatus; environment: BillingEnvironment; currentPeriodEnd: number | null }>(),
    ]);
    const subscriptions = providerRows.results ?? [];
    // Compatibility for existing Stripe rows. Test subscriptions never unlock
    // a live billing deployment; the normalized ledger handles all providers.
    const legacyStripeEntitlement = environment === "test" &&
      (legacyStripeAccount?.status === "active" || legacyStripeAccount?.status === "trialing") &&
      legacyStripeAccount.currentPeriodEnd !== null && legacyStripeAccount.currentPeriodEnd * 1000 > Date.now();
    const familyPlus = hasPlanEntitlement(subscriptions.map((row) => ({
      provider: row.provider, planKey: row.planKey, status: row.status,
      environment: row.environment, currentPeriodEnd: row.currentPeriodEnd,
    })), "family_plus", environment) || legacyStripeEntitlement;

    return profileJson({
      plan: familyPlus ? "family_plus" : "free",
      subscription: legacyStripeAccount ?? subscriptions.find((row) => row.planKey === "family_plus") ?? null,
      billingEnvironment: environment,
      checkoutReady: !!stripeEnv.STRIPE_SECRET_KEY?.startsWith("sk_test_") && !!stripeEnv.STRIPE_PRICE_FAMILY_PLUS_MONTHLY && !!stripeEnv.STRIPE_PRICE_FAMILY_PLUS_ANNUAL,
      portalReady: !!stripeEnv.STRIPE_SECRET_KEY?.startsWith("sk_test_") && !!legacyStripeAccount,
    });
  } catch { return profileJson({ error: "Subscription status is unavailable right now." }, 503); }
}
