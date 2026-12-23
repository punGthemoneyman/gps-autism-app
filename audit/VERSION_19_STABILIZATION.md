# GPS Autism — Version 19 stabilization review

Review date: September 25, 2026. Scope: repairs to Version 19, not a redesign. Verdict: **RED — NOT STABLE**. The authentication acceptance gate has not passed. Use fictional information only.

## Baseline and rollback — GO

- Project: `appgprj_6ab2716002bc8191bf25de97c5942c69`.
- Original source: `099d6dae965bc8afa228224a49c75ba6b79953cc`.
- Original saved Version 19: `appgprj_6ab2716002bc8191bf25de97c5942c69~appgver_41815537e7e48191ba6525c6b38a9c58`.
- Original successful deployment: `appgdep_6ab64d21430c8191b07b4aa6bd5be655`.
- Local rollback branch: `rollback/version-19`; the original source and saved deployment remain recoverable through Sites.
- Rollback procedure: redeploy that exact saved version using Sites, preserving the existing public audience. This repair adds no database migrations and deletes no production records. A code rollback is NOT a tested database/file disaster recovery procedure.
- Pre-repair observations: live sign-in and icon 404s; type/lint failures; a selected task date saved as “No date”; stale correction dialog initialization; weak upload/delete error feedback. Main guest navigation, demo Ask GPS, checklists, evaluation steps, and Our Story already worked.

## FIXED

1. Task entry reads the date actually selected before updating state. Browser retest displayed `2026-09-26` and its due-soon alert.
2. Calendar comparisons use local dates, avoiding UTC midnight changing “today” in Phoenix. Submitted-application correction tasks now get an actual date instead of the unprocessed string “Today”.
3. Correction dialog initializes from the current profile each time it opens. Reopening after a fictional correction showed the updated value. Copy no longer claims eligibility recalculation is connected.
4. Type errors in API response handling and optional storage access; React lint errors in effects/rendering; framework navigation lint error.
5. Safety-plan load failures are surfaced instead of silently treated as an empty plan.
6. Vault delete catches errors and shows status; repeated delete controls are disabled during the operation. Missing storage returns a controlled 503 for download/delete.
7. Pasted email text is cleared only after successful upload. Photo picker resets for retry. Invalid UTF-8 text files return unsupported-format feedback rather than a misleading server outage.
8. Provider specialty validation rejects inherited object keys such as `constructor`.
9. Added both Apple icon paths, Apple metadata, a favicon redirect to the existing logo, and robots.txt. Existing artwork and Our Story source were preserved.
10. Task completion exposes pressed state, empty Add is disabled, and selected navigation exposes the current page. Guest persistence instructions explicitly require sign-in.
11. Removed unused legacy components with fictitious operational metrics; these were not mounted working features. Removed unused imports. CommonJS test files have an appropriately scoped lint configuration.

## TESTED AND PASSING

**16 automated test cases passed; 0 failed in the final run.** These cases contain multiple assertions. Test count means named Node test cases, not every assertion, button, or end-to-end user journey. See `regression-results.txt`.

Coverage includes authentication rejection, cross-origin rejection, account isolation, stale-write protection for the main saved state, profile/photo permissions, workspace scopes, read-only roles, revocation, case assignment, review history, message restrictions, permission drafts, invitation email binding/expiry/replacement/single use, private file bytes/deletion, missing storage, invalid file content, safety plans, story editing, provider normalization/errors, safe auth return paths, and Phoenix date boundaries.

The tests use actual route code with in-memory SQLite and mocked identity/storage/upstream services. They do not prove platform authentication, production database persistence, a real second account, real R2 durability, or live AI.

**Guest preview regression: 24 explicit checks, 23 passed, 1 failed.**

- 12 navigation checks passed: My dashboard, Family & care team, My GPS, Ask GPS, Vault, Tasks, Resources, Safety plan, How to use GPS, Our Story, Support center, Operations. Protected destinations show sign-in guidance rather than protected data.
- 11 interaction checks passed: selected task date; task completion feedback; evaluation steps expand; four evaluation tasks added; demo Ask GPS response; SSI service selection; Have it pressed state; application stage retained after leaving/returning and reselecting SSI; follow-up task creation; correction value retained on dialog reopen; SSI resource filtering.
- 1 failed functional check: live provider lookup for ZIP 85032 returned “registry unavailable” in preview. Error handling worked, but provider lookup itself is not marked passing.
- Additional observations, not counted: guest upload disabled; logo/story visible; no application console error observed during this pass. Browser-extension metadata errors were present and are separate from the application.

TypeScript: pass. ESLint: 0 errors, 5 image-optimization warnings. Native image elements remain useful for private blob previews and existing branding; no claim of zero warnings. The first added provider test failed because its harness omitted URLSearchParams; that harness issue was corrected and the entire suite rerun successfully.

**Total counted regression checks: 40 executed, 39 passed, 1 failed.** Production sign-in additionally has a documented unresolved 404; it is production-log evidence, not a new browser execution in this count. Untested controls and blocked journeys are not counted as passes.

## Dependency gates

| Phase | Result | Evidence / remaining work |
|---|---|---|
| 0 Baseline | GO | Original source, saved version and deployment retained. |
| 1 Authentication | NO-GO | Platform-owned sign-in returned 404. Full account lifecycle, incorrect password, invalid session, refresh and iPhone tests not completed. |
| 2 Persistence | Not accepted | Isolated route tests pass; production save→logout→login→retrieve depends on Phase 1. Not every data type has unified persistence. |
| 3 Authorization | Partial | Backend Home/School/Therapy scope checks tested. Requested healthcare/DDD/ABA/specialist institutional policies not complete. |
| 4 Collaboration | NO-GO | Invitation logic tested with mocked identities; no genuine separate-account acceptance test. |
| 5 UI/assets | Partial | Navigation/repair checks pass; iPhone browser/layout and every signed-in control not verified. |
| 6 Vault | Not accepted | Ownership/error route tests pass; real storage lifecycle and multi-family association not validated. |
| 7 Document intelligence | Blocked/gated | AI unavailable; full classify/extract/requirements/missing-documents pipeline incomplete. |
| 8 Tasks | Partial | Existing title/category/date/completion and manual follow-ups work in preview; production persistence and richer fields/history/reminders unaccepted. |
| 9 Application prep | Partial | Existing nine program selectors/checklists preserved; full submission/decision/appeal workflows incomplete. No new eligibility claims added. |
| 10 Providers/resources | Partial | Official-source browsing/filtering retained; live lookup failed in preview. No availability or quality ranking invented. |
| 11 Ask GPS | Partial | Demo visibly labeled and tested. Live AI and permission-aware account context not accepted. |
| 12 Security/privacy | NO-GO for sensitive data | See review below. |
| 13 Full regression | Incomplete | 40 counted checks; authenticated, mobile and integration branches remain untested. |
| 14 Final review | RED | Critical authentication gate remains unresolved. |

Advanced dependent branches were not extended over failed authentication/persistence gates. Existing route tests and independent repairs continued.

## PARTIALLY WORKING

- Accounts currently use platform ChatGPT sign-in, not app-owned email/password registration or temporary passwords.
- Caregiver/Home, Teacher/School, Therapist and Counselor/Therapy scopes are enforced server-side; Family member, Viewer and Administrator are read-only within their assigned area. Specialties are descriptive and do not create separate record partitions. These roles are not a complete institutional disclosure policy.
- Personal profile/tasks/checklists, care workspaces and personal Vault are separate stores. “One family, one profile, one document system” is not yet a unified data model.
- Vault accepts practical common image, video, PDF, UTF-8 text/email and Office extensions, up to 25 MB/file and 100 files/account. Signature checking is not authenticity verification or malware scanning. Office/HEIC/TIFF/video display depends on device support. No inbound email address or messaging import exists.
- Matching is user-confirmed linking to a checklist; it does not verify clinical authenticity, agency acceptance or eligibility.
- Task reminders are in-app only; no push/email scheduler. Responsible person, reason, missing documents, durable source associations and complete task history are not uniformly implemented.
- Applications provide planning checklists and official links, not submission. Full 504, insurance, respite, caregiver, grant and appeal workflows remain incomplete.
- Provider search is exact-ZIP CMS NPI data, not distance-ranked or vetted for autism, insurance, funding, ages or waitlist.
- Safety is a saved test plan and one-time on-screen coordinates; it does not track anyone or send emergency alerts.
- Support requests have storage/workflow, not a staffed service commitment. Payments are not connected.

## BLOCKED — EXTERNAL DEPENDENCY

| Blocked item | Why | Exactly what unblocks it | Other work can continue? |
|---|---|---|---|
| Authentication | Dispatch-owned route returned 404; app follows documented flow. No supported auth repair control is available here. | Sites platform owner/support must repair routing/session identity for this project, then validate create/sign-in/refresh/sign-out/sign-in on iPhone and desktop. Evidence below. | Yes: isolated repairs/tests. No: accepting authenticated collaboration. |
| Production persistence and second-account test | Depend on valid sessions and genuinely separate test identities. | Working platform auth plus two authorized tester accounts; execute parent invitation→member acceptance→permitted action→parent history→revocation using fictional data. | Yes, independent branches. |
| Live Ask GPS and document review | No configured API key; no paid provider call validated. | User-controlled paid API access and secret configuration through supported tooling, approved model/schema, usage limits, then fictional-document integration tests. A ChatGPT subscription alone is not this configuration. | Yes. Demo remains usable. |
| Provider live results | Preview lookup returned unavailable; successful upstream connectivity not demonstrated. | Confirm CMS API accessibility from deployed runtime and run a successful traced search; repair connectivity/schema only from evidence. | Yes. Source links/filtering remain available. |
| Automatic invitations/reminders | Email/push provider and delivery jobs not implemented/configured. | Select/configure a delivery service, sender/domain, consent handling, scheduler and delivery/error tests. | Yes. Manual invitation links remain the current design. |
| iPhone/mobile validation | Current supported browser controls do not expose viewport resizing; no real iPhone session available to the agent. | Test on an actual iPhone or supported mobile test infrastructure at narrow widths, including keyboard, date picker, camera/clipboard, sign-in and uploads. | Yes, but mobile gate stays open. |
| Production privacy/compliance | Required organization agreements, policy applicability, security operations and legal review not validated. | Qualified security/legal review, applicable agreements and documented controls, independent testing and sign-off. | Yes with fictional data only. |

### Authentication evidence for platform investigation

- September 25, 2026, `2026-09-25T10:34:11.234Z` (03:34 Phoenix).
- `GET /signin-with-chatgpt?return_to=%2F` → HTTP 404.
- Request ID: `d5d47a834d2f061980b9db185453f925`.
- Worker version: `b3fee2ec-876c-4087-adad-1ff20abf23cf`.
- iPhone browser request. No credentials, cookies, IP addresses or personal identity values reproduced here.
- Do not add replacement app routes for the platform-owned sign-in/sign-out/callback paths or spoof identity headers. That would not repair platform authentication.

## STILL BROKEN / NOT PROVEN FIXED

- Production sign-in dead route remains unresolved; no claim that redeploying automatically repairs it.
- Live provider retrieval failed in preview.
- Full authenticated and iPhone journeys cannot be declared passing.
- Pasted-text retention and some signed-in error UI fixes are code-reviewed, with backend failure tests; their signed-in browser retests remain gated. New icon paths are included in the build but real iPhone icon retrieval remains to be confirmed.

## SECURITY / PRIVACY ISSUES

NO-GO FOR REAL SENSITIVE FAMILY DATA. Continue the visible beta restrictions on SSNs, medical, school, benefit and identifying documents.

Existing safeguards include backend identity checks, account/workspace scope filters, owner-only grants/revocation, private no-store responses, origin checks on mutations, private file access, and no account-context retrieval by Ask GPS. These are not compliance certification.

Outstanding validation/work includes platform session behavior and forged-header rejection; institution identity and guardian authority; consent applicability and records categories; finer minimum-necessary partitions; durable audit retention/integrity; account/data deletion; backup and restore drills; retention policies; encryption/key-management assurances; malware scanning; resource-abuse limits; security monitoring/incident response; third-party data processing; and HIPAA/FERPA/state-law applicability and agreements. This review is a technical gap list, not legal approval. Safety/profile writes beyond the main state do not all have optimistic concurrency safeguards.

## VERSION 20 CANDIDATES

After the critical foundation passes: unified family/workspace records; finer institution roles and consent; document classification with confidence/evidence; user-approved tasks with source IDs; richer application/appeal workflows; deliverable reminders; verified provider enrichment; permission-filtered AI context; organization administration and billing. They should not be used to conceal or delay the Version 19 authentication repair.

## FINAL STATUS

**RED — NOT STABLE**. Independent repairs improve the beta, and isolated tests pass. Authentication, production persistence through reauthentication, real second-account collaboration, mobile validation and production privacy controls have not met the acceptance gates.
