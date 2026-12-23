import { env } from "cloudflare:workers";
import { rawDb } from "@/lib/raw-db";
import { billingEnvironment } from "@/lib/stripe";
import { hasPlanEntitlement, type BillingEnvironment, type BillingProvider, type NormalizedSubscriptionStatus } from "@/lib/billing-entitlements";

export async function hasFamilyPlus(userId: string): Promise<boolean> {
  // The owner can explicitly enable a signed-in beta cohort while billing is not live.
  if ((env as typeof env & { COMMUNITY_BETA_ENABLED?: string }).COMMUNITY_BETA_ENABLED === "true") return true;
  const db = rawDb(), environment = billingEnvironment();
  const [legacy, subscriptions] = await Promise.all([
    db.prepare("SELECT status,current_period_end FROM billing_accounts WHERE user_id=?").bind(userId).first<{ status: string; current_period_end: number | null }>(),
    db.prepare("SELECT provider,plan_key AS planKey,status,environment,current_period_end AS currentPeriodEnd FROM billing_subscriptions WHERE user_id=?").bind(userId).all<{ provider: BillingProvider; planKey: string; status: NormalizedSubscriptionStatus; environment: BillingEnvironment; currentPeriodEnd: number | null }>(),
  ]);
  const legacyActive = environment === "test" &&
    (legacy?.status === "active" || legacy?.status === "trialing") &&
    legacy.current_period_end !== null && legacy.current_period_end * 1000 > Date.now();
  return legacyActive || hasPlanEntitlement((subscriptions.results || []).map((row) => ({
    provider: row.provider, planKey: row.planKey, status: row.status, environment: row.environment, currentPeriodEnd: row.currentPeriodEnd,
  })), "family_plus", environment);
}
