# GPS Autism implementation status

## This increment
- Persistent support case creation and founder management.
- Two lanes: technical support and family navigation.
- Case status updates and append-only server-generated history.
- Server authorization: authenticated families see only their cases; initial founder allowlist can manage cases.
- Removed shared anonymous fallback identity from family state API.
- Operations displays database read status and actual case counts, not simulated uptime.
- Replaced unsubstantiated resource verification labels and misleading completion messages.

## Verification
Run node --test scripts/test-support.cjs. Uses an isolated in-memory SQLite database and the actual support route code to verify anonymous rejection, cross-family isolation, non-staff update rejection, malformed input, cross-origin rejection, persistence and case history.
Production build: pnpm build.
These are automated route tests, not production security certification or browser end-to-end testing.

## Access blockers and remaining work
- Original GitHub repository could not be read with configured access. Consolidation with the old native app has not occurred.
- Ask GPS remains preset demonstration logic. Needs an approved AI service connection, retrieval grounding and evaluation.
- No real document storage, analysis or production document security review yet.
- Family onboarding and actual personalized roadmap generation remain to implement.
- Profile correction history currently lives in client-submitted state, not a server audit log; do not treat it as tamper resistant.
- Family autosave still needs concurrency control and rigorous schema validation before public beta.
- No staff hiring, phone service, outbound email delivery or promised response hours.
- No automated resource/policy watch, real uptime measurement, alerts, backup restore exercise or operational on-call owner.
- No Apple/Google developer access, signed native builds or store submissions.
- App remains private. All testing must use fictional information.

## Support operating procedure
Open Operations, inspect new cases, select Manage case, set status and add an update visible to the family. Never include private staff notes or diagnosis documents in case updates.
Technical staff should not receive Vault access merely to troubleshoot login. This release does not grant document access to staff.
Do not widen sharing until family isolation, staff role provisioning and public onboarding have been reviewed.
