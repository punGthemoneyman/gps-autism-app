import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
export * from "./collaboration";
export * from "./permissions";

export const appStates = sqliteTable("app_states", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull().unique(),
  stateJson: text("state_json").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const personalAudit = sqliteTable("personal_audit", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  actorId: text("actor_id").notNull(),
  action: text("action").notNull(),
  subjectId: text("subject_id"),
  createdAt: integer("created_at").notNull(),
});

export const supportCases = sqliteTable("support_cases", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  subject: text("subject").notNull(),
  lane: text("lane").notNull(),
  status: text("status").notNull(),
  updatedAt: integer("updated_at").notNull(),
  createdAt: integer("created_at").notNull(),
});
export const supportEvents = sqliteTable("support_events", {
  id: text("id").primaryKey(),
  caseId: text("case_id").notNull(),
  actorId: text("actor_id").notNull(),
  message: text("message").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const maintenanceEvents = sqliteTable("maintenance_events", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  severity: text("severity").notNull(),
  status: text("status").notNull().default("open"),
  summary: text("summary").notNull(),
  createdAt: integer("created_at").notNull(),
  resolvedAt: integer("resolved_at"),
}, (table) => ({
  statusTime: index("maintenance_events_status_time").on(table.status, table.createdAt),
}));

// Append-only review evidence for designer-only legal readiness tracking.
// Notes contain operational/legal sources only, never user or health data.
export const legalReadinessReviews = sqliteTable("legal_readiness_reviews", {
  id: text("id").primaryKey(),
  jurisdiction: text("jurisdiction").notNull(),
  controlKey: text("control_key").notNull(),
  status: text("status").notNull(),
  evidenceUrl: text("evidence_url").notNull(),
  note: text("note").notNull(),
  actorId: text("actor_id").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => ({
  subjectTime: index("legal_readiness_subject_time").on(table.jurisdiction, table.controlKey, table.createdAt),
}));

export const personProfiles = sqliteTable("person_profiles", {
  userId: text("user_id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  connection: text("connection").notNull(),
  bio: text("bio").notNull(),
  avatarVersion: integer("avatar_version").notNull().default(0),
  preferredLanguage: text("preferred_language").notNull().default("en"),
});

export const billingAccounts = sqliteTable("billing_accounts", {
  userId: text("user_id").primaryKey(),
  email: text("email").notNull(),
  customerId: text("customer_id").notNull().unique(),
  subscriptionId: text("subscription_id"),
  status: text("status").notNull(),
  priceId: text("price_id"),
  currentPeriodEnd: integer("current_period_end"),
  updatedAt: integer("updated_at").notNull(),
});

export const stripeEvents = sqliteTable("stripe_events", {
  id: text("id").primaryKey(),
  receivedAt: integer("received_at").notNull(),
});

// Provider-neutral subscription ledger. Store integrations verify their own
// signed receipts/webhooks, then write a normalized record here. Feature
// access is derived from this ledger, never from client-provided state.
export const billingSubscriptions = sqliteTable("billing_subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  provider: text("provider").notNull(),
  providerSubscriptionId: text("provider_subscription_id").notNull(),
  providerCustomerId: text("provider_customer_id"),
  planKey: text("plan_key").notNull(),
  status: text("status").notNull(),
  environment: text("environment").notNull(),
  currentPeriodEnd: integer("current_period_end"),
  cancelAtPeriodEnd: integer("cancel_at_period_end").notNull().default(0),
  verifiedAt: integer("verified_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  lastEventId: text("last_event_id").notNull(),
}, (table) => ({
  providerSubscriptionUnique: uniqueIndex("billing_subscriptions_provider_subscription_unique").on(table.provider, table.providerSubscriptionId),
  userIndex: index("billing_subscriptions_user_idx").on(table.userId),
  userEnvironmentIndex: index("billing_subscriptions_user_environment_idx").on(table.userId, table.environment),
  providerCheck: check("billing_subscriptions_provider_check", sql`${table.provider} in ('stripe', 'apple', 'google_play')`),
  environmentCheck: check("billing_subscriptions_environment_check", sql`${table.environment} in ('test', 'live')`),
  statusCheck: check("billing_subscriptions_status_check", sql`${table.status} in ('active', 'trialing', 'grace_period', 'past_due', 'pending', 'canceled', 'expired', 'revoked', 'unpaid', 'unknown')`),
}));

// Provider-scoped idempotency prevents webhook redelivery from applying an
// event more than once, including if two providers use the same event ID.
export const billingProviderEvents = sqliteTable("billing_provider_events", {
  id: text("id").primaryKey(),
  provider: text("provider").notNull(),
  eventId: text("event_id").notNull(),
  receivedAt: integer("received_at").notNull(),
}, (table) => ({
  providerEventUnique: uniqueIndex("billing_provider_events_provider_event_unique").on(table.provider, table.eventId),
  providerCheck: check("billing_provider_events_provider_check", sql`${table.provider} in ('stripe', 'apple', 'google_play')`),
}));

export const siteStory = sqliteTable("site_story", {
  id: text("id").primaryKey(),
  text: text("text").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const sampleUploads = sqliteTable("sample_uploads", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  filename: text("filename").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const aiUsage = sqliteTable("ai_usage", {
  id: text("id").primaryKey(),
  count: integer("count").notNull(),
});

export const safetyPlans = sqliteTable("safety_plans", {
  userId: text("user_id").primaryKey(),
  planJson: text("plan_json").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const videoMeetings = sqliteTable("video_meetings", {
  id: text("id").primaryKey(),
  space: text("space").notNull(),
  hostEmail: text("host_email").notNull(),
  guestEmail: text("guest_email").notNull(),
  title: text("title").notNull(),
  startsAt: integer("starts_at").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  status: text("status").notNull().default("scheduled"),
  createdAt: integer("created_at").notNull(),
}, (table) => ({
  hostScheduleIndex: index("video_meetings_host_schedule_idx").on(table.hostEmail, table.startsAt),
  guestScheduleIndex: index("video_meetings_guest_schedule_idx").on(table.guestEmail, table.startsAt),
  spaceScheduleIndex: index("video_meetings_space_schedule_idx").on(table.space, table.startsAt),
  statusCheck: check("video_meetings_status_check", sql`${table.status} in ('scheduled', 'cancelled', 'completed')`),
  durationCheck: check("video_meetings_duration_check", sql`${table.durationMinutes} in (15, 30, 45, 60)`),
}));

export const emailAccounts = sqliteTable("email_accounts", {
  email: text("email").primaryKey(),
  userId: text("user_id").notNull(),
  createdAt: integer("created_at").notNull(),
});

// Email hashes retained after owner removal prevent the same account from
// immediately recreating a GPS Autism login. The raw address is not stored.
export const blockedAccounts = sqliteTable("blocked_accounts", {
  emailHash: text("email_hash").primaryKey(),
  removedAt: integer("removed_at").notNull(),
  removedBy: text("removed_by").notNull(),
});

export const emailLoginCodes = sqliteTable("email_login_codes", {
  email: text("email").primaryKey(),
  codeHash: text("code_hash").notNull(),
  expiresAt: integer("expires_at").notNull(),
  attempts: integer("attempts").notNull().default(0),
  lastSentAt: integer("last_sent_at").notNull(),
  windowStart: integer("window_start").notNull(),
  sendsInWindow: integer("sends_in_window").notNull(),
});

export const emailSessions = sqliteTable("email_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  email: text("email").notNull(),
  userId: text("user_id").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

export const emailLoginRates = sqliteTable("email_login_rates", {
  addressHash: text("address_hash").primaryKey(),
  windowStart: integer("window_start").notNull(),
  count: integer("count").notNull(),
});

// Family Plus community features. Every community-visible record is tied to a
// signed-in author; discovery is opt-in and never uses child profile data.
export const communityProfiles = sqliteTable("community_profiles", {
  userId: text("user_id").primaryKey(),
  displayName: text("display_name").notNull(),
  bio: text("bio").notNull().default(""),
  region: text("region").notNull().default(""),
  joined: integer("joined").notNull().default(0),
  discoverable: integer("discoverable").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => ({ discoverIndex: index("community_profiles_discovery_idx").on(table.joined, table.discoverable) }));

export const communityGroups = sqliteTable("community_groups", {
  id: text("id").primaryKey(),
  creatorId: text("creator_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  region: text("region").notNull().default(""),
  createdAt: integer("created_at").notNull(),
});

export const communityGroupMembers = sqliteTable("community_group_members", {
  id: text("id").primaryKey(),
  groupId: text("group_id").notNull(),
  userId: text("user_id").notNull(),
  role: text("role").notNull().default("member"),
  joinedAt: integer("joined_at").notNull(),
}, (table) => ({ groupMemberUnique: uniqueIndex("community_group_member_unique").on(table.groupId, table.userId), userIndex: index("community_group_member_user_idx").on(table.userId) }));

export const communityPosts = sqliteTable("community_posts", {
  id: text("id").primaryKey(),
  authorId: text("author_id").notNull(),
  kind: text("kind").notNull().default("post"),
  content: text("content").notNull(),
  groupId: text("group_id"),
  mediaKey: text("media_key"),
  mediaMime: text("media_mime"),
  eventStartsAt: integer("event_starts_at"),
  eventLocation: text("event_location"),
  sourceSpace: text("source_space"),
  sourceEntry: text("source_entry"),
  createdAt: integer("created_at").notNull(),
}, (table) => ({
  feedIndex: index("community_posts_feed_idx").on(table.createdAt),
  groupFeedIndex: index("community_posts_group_feed_idx").on(table.groupId, table.createdAt),
  kindCheck: check("community_posts_kind_check", sql`${table.kind} in ('post', 'event', 'care_share')`),
}));

export const communityConnections = sqliteTable("community_connections", {
  id: text("id").primaryKey(),
  requesterId: text("requester_id").notNull(),
  recipientId: text("recipient_id").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => ({
  connectionUnique: uniqueIndex("community_connection_pair_unique").on(table.requesterId, table.recipientId),
  recipientStatusIndex: index("community_connection_recipient_status_idx").on(table.recipientId, table.status),
  statusCheck: check("community_connection_status_check", sql`${table.status} in ('pending', 'accepted', 'declined')`),
}));

export const communityBlocks = sqliteTable("community_blocks", {
  id: text("id").primaryKey(),
  blockerId: text("blocker_id").notNull(),
  blockedId: text("blocked_id").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => ({ blockUnique: uniqueIndex("community_block_pair_unique").on(table.blockerId, table.blockedId) }));

export const communityReactions = sqliteTable("community_reactions", {
  id: text("id").primaryKey(),
  postId: text("post_id").notNull(),
  userId: text("user_id").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => ({ reactionUnique: uniqueIndex("community_reaction_unique").on(table.postId, table.userId), postIndex: index("community_reaction_post_idx").on(table.postId) }));

export const communityComments = sqliteTable("community_comments", {
  id: text("id").primaryKey(),
  postId: text("post_id").notNull(),
  authorId: text("author_id").notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => ({ commentFeedIndex: index("community_comments_post_idx").on(table.postId, table.createdAt) }));

export const communityMessages = sqliteTable("community_messages", {
  id: text("id").primaryKey(),
  senderId: text("sender_id").notNull(),
  recipientId: text("recipient_id").notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => ({ messageThreadIndex: index("community_messages_thread_idx").on(table.senderId, table.recipientId, table.createdAt) }));

export const communityEventRsvps = sqliteTable("community_event_rsvps", {
  id: text("id").primaryKey(),
  postId: text("post_id").notNull(),
  userId: text("user_id").notNull(),
  status: text("status").notNull().default("going"),
  updatedAt: integer("updated_at").notNull(),
}, (table) => ({ rsvpUnique: uniqueIndex("community_event_rsvp_unique").on(table.postId, table.userId), rsvpCheck: check("community_event_rsvp_status_check", sql`${table.status} in ('going', 'not_going')`) }));

export const communityRecommendations = sqliteTable("community_recommendations", {
  id: text("id").primaryKey(),
  providerKey: text("provider_key").notNull(),
  providerName: text("provider_name").notNull(),
  specialty: text("specialty").notNull(),
  region: text("region").notNull().default(""),
  note: text("note").notNull().default(""),
  authorId: text("author_id").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => ({
  providerAuthorUnique: uniqueIndex("community_recommendation_provider_author_unique").on(table.providerKey, table.authorId),
  providerRankIndex: index("community_recommendation_rank_idx").on(table.providerKey, table.createdAt),
}));

export const communityReports = sqliteTable("community_reports", {
  id: text("id").primaryKey(),
  postId: text("post_id").notNull(),
  reporterId: text("reporter_id").notNull(),
  reason: text("reason").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => ({ reportUnique: uniqueIndex("community_report_unique").on(table.postId, table.reporterId) }));

export const careEntryMedia = sqliteTable("care_entry_media", {
  id: text("id").primaryKey(),
  entryId: text("entry_id").notNull().unique(),
  space: text("space").notNull(),
  objectKey: text("object_key").notNull().unique(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  authorId: text("author_id").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => ({ careMediaSpaceIndex: index("care_entry_media_space_idx").on(table.space, table.entryId) }));
