export type BillingProvider = "stripe" | "apple" | "google_play";
export type BillingEnvironment = "test" | "live";
export type NormalizedSubscriptionStatus =
  | "active" | "trialing" | "grace_period" | "past_due" | "pending"
  | "canceled" | "expired" | "revoked" | "unpaid" | "unknown";

/**
 * Normalized shape shared by web checkout, Apple StoreKit and Google Play.
 * Only server-verified provider events/receipts may produce these records.
 */
export type NormalizedSubscription = {
  provider: BillingProvider;
  userId: string;
  providerSubscriptionId: string;
  planKey: string;
  status: NormalizedSubscriptionStatus;
  environment: BillingEnvironment;
  currentPeriodEnd: number | null;
  cancelAtPeriodEnd: boolean;
  verifiedAt: number;
};

export type Entitlement = {
  key: string;
  active: boolean;
  source: BillingProvider | null;
  expiresAt: number | null;
};

/**
 * Keep plan access rules in one place. A verified subscription must be for
 * the expected environment and plan, remain paid through its period end, and
 * have a provider status that permits access. A cancellation scheduled for
 * period end remains active until its verified paid-through date.
 */
export function hasPlanEntitlement(
  subscriptions: readonly Pick<NormalizedSubscription, "provider" | "planKey" | "status" | "environment" | "currentPeriodEnd">[],
  planKey: string,
  environment: BillingEnvironment,
  now = Date.now(),
): boolean {
  return subscriptions.some((subscription) =>
    subscription.planKey === planKey &&
    subscription.environment === environment &&
    (subscription.status === "active" || subscription.status === "trialing" || subscription.status === "grace_period") &&
    subscription.currentPeriodEnd !== null &&
    subscription.currentPeriodEnd > now,
  );
}

export function entitlementFromSubscriptions(
  subscriptions: readonly NormalizedSubscription[],
  planKey: string,
  environment: BillingEnvironment,
  now = Date.now(),
): Entitlement {
  const match = subscriptions.find((subscription) =>
    subscription.planKey === planKey &&
    subscription.environment === environment &&
    (subscription.status === "active" || subscription.status === "trialing" || subscription.status === "grace_period") &&
    subscription.currentPeriodEnd !== null &&
    subscription.currentPeriodEnd > now,
  );
  return {
    key: planKey,
    active: !!match,
    source: match?.provider ?? null,
    expiresAt: match?.currentPeriodEnd ?? null,
  };
}

export function stripeStatusToNormalized(status: string | undefined): NormalizedSubscriptionStatus {
  switch (status) {
    case "active": return "active";
    case "trialing": return "trialing";
    case "past_due": return "past_due";
    case "canceled": return "canceled";
    case "unpaid": return "unpaid";
    case "incomplete": return "pending";
    case "incomplete_expired": return "expired";
    case "paused": return "pending";
    default: return "unknown";
  }
}
