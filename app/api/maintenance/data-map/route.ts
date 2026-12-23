import { supportIdentity } from "@/lib/support-auth";
import { profileJson } from "@/lib/profile-access";

const categories = [
  { name: "Accounts and sign-in", data: "Platform identity or email; user ID, email, name, profile details and preferred language; login-code/session metadata." },
  { name: "Person and care profiles", data: "Age, diagnoses/conditions, communication, strengths, needs, routines, safety, medications, medical care, goals, journey and private notes." },
  { name: "Care and organization records", data: "Workspace members and invitations; free-text care, school and therapy entries; role/scope; authorization attestations, purpose and expiration." },
  { name: "Files and safety planning", data: "Uploaded file bytes and metadata, profile/care photos, community media, contacts, phone numbers, meeting places and notes." },
  { name: "Community and support", data: "Profiles, regions, posts, comments, messages, group/event details, recommendations, reports, support cases and messages." },
  { name: "Location, billing and meetings", data: "Search ZIP/state/specialty; account and subscription identifiers; meeting title, participants, time and duration." },
];

const flows = [
  { name: "Cloudflare Workers, D1 and R2", data: "App requests and records in D1; uploaded bytes/media in R2.", observed: "The source declares DB and BUCKET bindings and stores app/workspace data in D1 and files in R2.", confirm: "Production account/plan, regions, access, encryption, logs, backups, retention, deletion and service terms." },
  { name: "OpenAI · optional Ask GPS", data: "Up to 8 conversation turns (1,200 characters each), plus optional state and ZIP.", observed: "Signed-in route sends prompt/location to Responses API with store:false; source/UI supports demo mode when no API key is connected.", confirm: "Whether enabled, account data controls, retention, abuse-monitoring logs, contract and subprocessors. store:false alone does not establish zero retention." },
  { name: "OpenAI · optional document review", data: "Uploaded document bytes or extracted text and a fixed review prompt.", observed: "Signed-in route sends the selected R2 object for analysis when an API key is configured; request uses store:false.", confirm: "Whether enabled, account terms, file handling, retention and logs. Documents could contain real sensitive information." },
  { name: "Google Cloud Translation · optional", data: "Approved interface phrases and source/target languages.", observed: "Route only accepts strings in the approved UI catalog; record and message content is rejected.", confirm: "Whether configured, project/account terms, retention, billing, quota, consent and coverage of critical notices." },
  { name: "CMS NPI provider search", data: "Search ZIP, state and taxonomy/specialty.", observed: "Server sends these fields to CMS NPI API; results are NPI listings and do not establish licensing, availability or quality.", confirm: "Request logging/retention and disclosure to users. This is an explicit location disclosure." },
  { name: "Google Maps and linked directories", data: "Provider street address or parameters included in a resource link.", observed: "App opens an external Maps/directory URL; source does not automatically append a family profile to a normal link.", confirm: "Actual link parameters. On click, destination receives the request and may receive network/device metadata under its terms." },
  { name: "LiveKit · optional meetings", data: "Meeting schedule metadata; host/guest email is used as token identity/name.", observed: "Token route grants one-hour publish/subscribe access when LiveKit configuration is present; app source does not show recording.", confirm: "Whether enabled, hosting model/region, analytics, recording/egress, media retention, contract and accessibility features." },
  { name: "Resend · optional email", data: "Login codes, invite recipient email/join link, and generic maintenance alerts.", observed: "Email paths require configured credentials; maintenance alert copy is intended to omit user prompts and health details.", confirm: "Whether enabled, account/domain, delivery logs, retention, alert recipient and vendor terms." },
  { name: "Stripe · test-gated checkout", data: "User ID/email, customer/subscription IDs, selected plan and webhook event/status.", observed: "Checkout code requires an sk_test_ key and reports test-mode readiness.", confirm: "Verify live deployment variables and Stripe project are test-only; confirm vendor data and retention." },
  { name: "Hosting identity", data: "Identity claims/account identifiers supplied by the hosting platform, if that sign-in path is active.", observed: "Source supports host-provided identity and a separate email sign-in flow.", confirm: "Which path is active, claims shared, account linking/deletion, and applicable platform terms." },
];

const lifecycle = [
  "Email verification codes are designed to expire after 10 minutes; email sessions after 14 days; meeting tokens after 60 minutes.",
  "Account deletion removes many personal rows and owned objects, but is blocked for workspace owners and active/unresolved subscriptions. Shared workspace/profile data may remain; a hashed email marker is retained to prevent immediate account recreation.",
  "No general D1/R2, backup, support, upload, AI-usage, or processor retention schedule was established by source review. Expiry fields do not by themselves prove automated cleanup.",
  "The beta asks users for fictional/redacted data, but code accepts free text and uploads after sign-in. A notice is not a technical block against real sensitive data.",
];

const reviewItems = [
  "Confirm operator legal identity, privacy/security contacts, user model, intended ages, direct child access and partner/government relationships.",
  "Inventory live secrets and vendor accounts without copying secret values; obtain current contracts, BAAs/DPAs where applicable, retention terms and subprocessors.",
  "Have counsel decide which federal/state privacy, child, health, education, accessibility and communications obligations apply to the actual relationships and flows.",
  "Set and implement retention, backup expiry, account-deletion behavior, incident response, access review and the public notices/consent language.",
  "Test tenant isolation, roles, deletion, accessibility and any enabled AI, translation or meeting functions before unrestricted production use.",
];

export async function GET() {
  const actor = await supportIdentity();
  if (!actor) return profileJson({ error: "Sign in required." }, 401);
  if (!actor.staff) return profileJson({ error: "Designer access required." }, 403);
  return profileJson({
    reviewedAt: "2026-10-05",
    scope: "Repository/source review only. Production configuration, vendor contracts, live records and legal applicability are not verified.",
    categories,
    flows,
    lifecycle,
    reviewItems,
  });
}
