# GPS Autism MVP and release system

**Status:** working product and engineering baseline for the version 84 source archive  
**Purpose:** make product scope, data handling, permissions, release decisions, pilot operation, and ongoing ownership reviewable in one place.  
**Not a certification:** this document is an engineering plan. It does not establish legal compliance, security certification, accessibility conformance, or production readiness.

## 1. First release purpose and boundaries

### Intended first release

GPS Autism's first bounded release helps a parent or caregiver organize a fictional family support journey: understand next steps, track tasks, prepare for benefits or school applications, coordinate with an invited care team in limited areas, and find public resources. The release is a **family coordination and resource-navigation beta**. It is not a clinical, emergency-response, school-record, benefits-determination, or payer platform.

### Included in the current beta baseline

- Parent/family journey planning, tasks, application-preparation checklists, public resource links, and provider-directory lookups.
- Family and professional workspaces with explicit membership, scoped areas, invitations, role-limited actions, and revocation.
- Fictional or redacted test data only. Testers must not submit actual diagnoses, medical or school records, benefit letters, SSNs, child photos, precise safety plans, or other private records.
- App deployment through ChatGPT Sites on Cloudflare Workers, with D1/R2 bindings declared by the Site. Site source history and the deployed version are tracked separately.
- An invited, small pilot with named adults and scripted tasks. This beta is not evidence that a public or institution-wide launch is safe.

### Explicitly outside the first release

- Real protected health, school, financial-benefit, or child records; production document extraction; or cross-organization records exchange.
- Diagnosis, treatment recommendations, eligibility decisions, emergency monitoring, or promises that an agency/provider will accept a document or pay for the service.
- General free-text school/clinical messaging, legally operative consent or electronic signatures, institution-verified identities, or unrestricted institutional caseload management.
- Live AI, automatic translation, billing, paid subscriptions, payer contracts, or commercial service-level commitments unless separately configured, reviewed, and proven end-to-end.
- Native iOS/Android store distribution or claims that the web app is a finished mobile application.

Any change to these boundaries requires an owner decision, documented use case, data-flow/privacy review, permission tests, accessibility review, operational owner, and a release decision. A feature being present in the interface does not mean the connected service is enabled or ready for real information.

## 2. Source, build, and release workflow

### Source of truth

1. Treat the GPS Autism Site's source repository and its saved Site versions as distinct assets. Git commit SHA identifies source; a saved Site version identifies a deployable snapshot; a successful deployment identifies what is live. Record all three for every release.
2. Before editing, open the selected Site source using the Sites source workflow and check project ID, branch, current commit, clean/dirty status, and current live version. Never initialize over an existing checkout or force-push.
3. Make one reviewable change set. Keep secrets, customer records, local runtime state, and generated caches out of source control.
4. Run the release gate in `scripts/release-check.mjs`. The gate runs the route/regression suite followed by the production build; it stops on first failure.
5. Push the exact checked source commit. Save a Site version with that commit and its matching archive. Deploy only the saved version, then verify the terminal deployment state and deployed URL.
6. Record release date/time, version number, commit SHA, test/build result, deployment ID/status, known limitations, and rollback target in `RELEASE_LOG.md`.
7. If any step fails, do not describe the release as live. Preserve the local changes and error details, repair the cause, rerun the same gate, and then resume.

**Current access limitation:** the source archive can be reviewed locally, but the Sites helper in this runtime returned “Unable to prepare the Site” when opening the remote checkout. No source push, new saved version, or deployment is claimed by this document. Re-establishing a supported checkout is a prerequisite for publishing changes.

## 3. Data inventory and obligations before collection

The existing `DATA_FLOW_MAP_COUNSEL_REVIEW.md` is the source inventory. It identifies account identity, child/person profiles, disability/health details, school and care notes, roles/invitations/consent drafts, safety plans, uploaded media, community content, location searches, support/operations records, billing, and meeting scheduling. It also maps code-observed external services and lists configuration facts that code alone cannot establish.

### Data handling rules for the first release

| Class | Examples | MVP rule | Required before real-data use |
|---|---|---|---|
| Account identity | Platform user ID, email, name, sign-in/session data | Use only for authentication, workspace membership, and account support. Keep stable user ID as authorization key. | Confirm identity provider, account lifecycle, session expiry, account recovery, log exposure, and deletion/retention behavior. |
| Child and family details | Name, age, condition, needs, routines, care contacts | Fictional/redacted only in beta. Collect only fields needed for the parent journey. Do not create child-owned sign-in accounts in MVP. | Counsel-approved child privacy/guardian model, purpose and lawful basis, guardian authority process, retention/deletion plan, notices and verifiable consent if required. |
| Health, school, benefits, free text | Diagnosis, IEP, provider notes, award letters, support details | No real records. Do not place such data in general messages, community posts, or support tickets. | Data minimization, access controls, encryption, tenant separation, audited access, consent/authorization workflow, vendor terms, retention, deletion, incident response, and jurisdiction review. |
| Uploaded files/media | Images, PDFs, care/profile photos | Use fictional or redacted samples only; do not upload actual child images or records. | Private object access, signed/authorized reads, malware/content controls, retention and deletion verification, backup lifecycle, vendor review, and upload threat tests. |
| Location/search | ZIP, state, provider query | Use approximate search inputs only; do not store continuous or precise child location in this MVP. Provider search is discovery, not quality ranking. | Purpose and retention review, vendor disclosure, location permission choice if precise location is ever added, and independent validation of directory coverage. |
| Community and messaging | Posts, replies, direct coordination messages | Use approved, limited coordination flows; fictional data only. No medical/school records or emergency messaging. | Moderation/report response ownership, abuse escalation, consent/recipient rules, deletion, safety operations, and accessible controls. |
| Billing/integrations | Customer/subscription IDs, AI/translation/media providers | Treat as disabled until a live configuration and complete transaction are verified. Never claim a connected route is operational from source presence alone. | Vendor account and contract review, secrets management, webhook signature/replay tests, clear pricing/refunds, and support ownership. |

Before a new sensitive field or vendor is introduced, write down: purpose, exact fields, source, destination, who can read/write, retention/deletion, external recipients, legal questions, and the test that proves the access rule. The operator and counsel must validate deployed settings, contracts, subprocessors, logs, and regional storage; source code cannot prove those facts.

## 4. Main journeys and permission model

### MVP journeys to prototype and test

1. **Parent starts a journey:** signs in, creates a fictional person profile, chooses a support area, sees a small set of next steps, saves, reloads, and confirms the same state remains.
2. **Parent prepares an application:** opens a public official source, marks what is needed/have/ask, adds a follow-up task, saves, and confirms the checklist does not assert eligibility or agency acceptance.
3. **Owner invites a helper:** owner selects a known email and minimum role/area, sends or copies the invitation, helper accepts with the invited identity, sees only the assigned workspace/areas, and owner revokes access; helper must lose access on the next request.
4. **Professional switches cases:** each workspace is isolated; user sees only assigned cases and fields. Test cross-family reads/writes, stale invitations, wrong-email acceptance, role escalation, revocation, and media access.
5. **Tester reports a problem:** support receives a non-sensitive description and route/version; the tester is told not to include records, passwords, or codes. An owner triages, assigns, records a reproducible issue, and closes it with evidence.

### Permission invariants

- Authentication identifies the user; it does not grant access to a family or case.
- A workspace owner manages membership. A member may act only within the explicitly granted workspace and areas. A viewer is read-only. A revoked or expired member has no subsequent read/write access.
- Every API read/write checks the server-side actor, active membership, workspace, area, and requested action. Hiding a button is not authorization.
- Client-supplied role, owner ID, patient ID, workspace ID, or scope is untrusted; server derives and validates authority from stored membership.
- Files, photos, conversations, exports, search results, and counts follow the same workspace/area boundary as their parent record.
- Consent drafts and acknowledgments record intent only; they do not activate protected-record sharing or claim legal sufficiency.
- Administrative or organization membership never grants access to a family workspace by itself.

The executable policy currently lives in `lib/care-policy.ts`, `db/permissions.ts`, and server route checks. Changes to these invariants require route-level regression tests, including negative tests for every denied path.

## 5. Small complete MVP and scalable structure

Keep a modular monolith in the current Next/Vinext application and Cloudflare Workers hosting path. Avoid splitting services until measured load, team ownership, or a vendor boundary requires it.

- **Presentation:** `app/` pages and components; no client-only security decisions.
- **Routes/use cases:** `app/api/` validates input, authenticates, authorizes, applies rate limits, and returns no-store responses where personal data is involved.
- **Domain policy:** `lib/` and `db/permissions.ts` contain role/scope rules, validation, data minimization, and reusable domain logic.
- **Persistence:** D1/Drizzle for structured records; R2 for private file bytes; store metadata separately and apply authorization on every retrieval.
- **External adapters:** provider lookup and optional AI, translation, email, payments, and meetings are isolated behind configuration and vendor-specific verification. Disabled integrations return an explicit unavailable state.
- **Operations:** release log, regression suite, incident/support triage, backup/deletion evidence, and named operator responsibilities.

The MVP is complete only when the five journeys above work end-to-end with fictional accounts, both allowed and denied actions are tested, data survives expected save/reload behavior, failures are understandable, and the release gate passes.

## 6. Security, accessibility, and release gates

### Required engineering checks for every release

- Automated route/regression tests and production build (`npm run release:check`).
- Authorization negative tests for cross-user, cross-family, cross-area, wrong-role, expired/revoked membership, and file/media access.
- Input validation, same-origin write protection, rate limits for sensitive/expensive endpoints, no-store behavior, and safe error responses.
- Secret scan and dependency review before any external repository release; never commit API keys, tokens, production exports, or local databases.
- Keyboard-only review, visible focus, semantic headings/labels, accessible names and state, error announcements, 200% zoom/reflow, contrast, and touch target review on each main journey.
- Manual browser test on phone and desktop, including signed-in owner and invited helper accounts. Automated route tests or a guest preview do not replace this.
- A release record with pass/fail/blocked evidence. A failed security or authorization test blocks release. Missing legal, data, or operational prerequisites block real-data use even if a fictional beta can remain available.

### Pre-real-data launch gates

1. Named legal operator, approved privacy notice/terms/accessibility statement, child privacy and state/jurisdiction review.
2. Confirmed service inventory, vendor contracts/BAAs where applicable, data regions, access/logging/backup/deletion settings, and incident/breach procedure.
3. Independent security assessment and remediation of critical/high findings; verified account deletion, workspace revocation, and file deletion behavior.
4. Accessibility review by disabled users and documented conformance evidence for agreed standard and target audience.
5. Support coverage, escalation owner, uptime/error monitoring, restore drill, release/rollback owner, and tested communication templates.
6. Explicit go/no-go by product owner and relevant legal/security/operations owners. No single code review substitutes for these approvals.

## 7. Limited pilot

### Pilot shape

- Start with 3–5 parent/caregiver households, one adult owner per household, and only the adult helpers needed to test a journey. Use fictional or redacted details.
- Run for two weeks or until all five MVP journeys have been attempted twice, whichever comes later. Do not recruit schools, clinics, or public agencies as data processors in this phase.
- Give testers the current build/version, data rules, task script, reporting contact, and stop/report instructions. Confirm they can withdraw and request test-account cleanup.

### Evidence to capture

For each scripted task record: tester role, device/browser, build/version, success/failure, time-to-complete, point of confusion, accessibility barrier, unexpected data shown, permission denial/allow result, and issue ID. Do not collect actual record contents in feedback.

### Expand / hold / stop decision

- **Expand one cohort at a time** only if all critical journeys complete, no unresolved critical/high privacy/security/accessibility defects remain, all testers can explain who sees their data, and support/rollback owners are available.
- **Hold** if users cannot complete tasks reliably, permission behavior is unclear, accessibility barriers block a journey, or operational response is not staffed. Fix, retest with the same protocol, and record evidence.
- **Stop and contain** on suspected unauthorized access, real sensitive data exposure, or data loss: disable affected path, preserve relevant logs without spreading content, notify the named incident owner, follow counsel-approved obligations, and do not resume until cause and remediation are verified.

Pilot feedback is usability and reliability evidence. It is not proof of clinical effectiveness, legal compliance, security certification, market demand, or payer willingness.

## 8. Ongoing service operations

Before an ongoing service is offered, assign a named owner and backup for: product decisions, code/release, privacy/legal requests, security incidents, support, billing/refunds (if enabled), provider directory accuracy, content review, and accessibility issues. Publish response expectations only after coverage is real.

### Routine cadence

- **Every release:** run release gate, deploy saved version, smoke-test sign-in and core journey, record rollback version, monitor error/worker logs, and note known issues.
- **Weekly during pilot:** review support and safety reports, open security/accessibility bugs, and pilot completion evidence; do not copy user record content into issue trackers.
- **Monthly:** review dependency and secret posture, role/access samples, deletion/backup evidence, vendor/configuration changes, uptime/errors, provider-source freshness, and outstanding privacy/legal decisions.
- **Quarterly or on material change:** revisit data map, threat model, retention, vendors, child/state obligations, incident contacts, accessibility, and cohort/expansion criteria.

Operational service status must be stated as one of: **not configured**, **configured but unverified**, **verified in test**, or **verified in production**. A route, button, vendor SDK, or saved version alone is not proof of an operational service.

## Decision record

The first product decision in this baseline is to keep the near-term release a fictional-data family coordination beta focused on parent journey planning, application preparation, and scoped care-team coordination. Real health, school, benefits, child-image, AI-document, payment, and institutional workflows remain behind explicit gates. This scope is intentionally small enough to test end-to-end and to support a clear go/no-go decision.
