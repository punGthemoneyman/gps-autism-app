# Family testing release — 2026-09-24

Implemented: account email and sign-out link, editable fictional nickname and region, empty personal task list for new accounts, task-derived dashboard progress, explicit Save changes, visible save errors, unsaved-navigation warning, strict server payload validation, same-origin writes, no-store responses, and atomic stale-write rejection.

Personal profiles are account-specific. Collaboration workspaces are shared independently through their existing role and area permissions. Site access must be granted separately by the owner using the tester's exact sign-in email. Do not make the app public to avoid invitation setup.

Verification: state route regression checks cover authentication, two-account isolation, malformed state, cross-origin rejection, read-after-write, and stale-version conflict protection. Existing support and collaboration permission tests must pass before publishing. Managed preview renders the new empty state and handles unauthenticated profile loading; authenticated browser testing is still needed because preview does not provide the hosted identity.

Production blockers remain: live AI/API credentials and billing; subscription payment provider and approved prices; institutional caseload and administrative workflows; secure document storage/analysis; independent security/privacy review, operational response coverage, and end-to-end testing with invited accounts. OpenAI Developers installation was declined this turn. No payment account was created, no charge authorized, and no invitation sent without a recipient address.

This release is a testable collaboration beta, not a finished institutional product. Use fictional data only.

## Profile and founder story update — 2026-09-24

Signed-in people can edit their own care team name, connection to the person supported, optional bio, and photo. A workspace owner can set a workspace photo for a family, school or therapy location. Server-side access checks restrict person photos and profile details to active members of the same workspace; owners control membership. Images are center-cropped client-side and saved to a private R2 bucket, with protected reads. The current beta still asks people to avoid private child photos.

Our story is public; the founder account can edit its text. It includes a proposed family story involving Christina and a founder-only inventory of planned tiers and what actually works. Plans do not grant completed features, and billing is inactive. The text can be edited by the founder before broader sharing.

## Care team coordination messages

Active workspace participants can see the other active participants' pictures and optional bios and open a private two-person conversation from each member card. The server checks workspace access and both parties' current membership on every read and send. Every message is one of five fixed coordination templates; the server rejects all other content, attachments, and free-text message bodies. This prevents the messaging feature itself from accepting school records or medical details. It does not classify or legally authorize records in the separate Goal and Session fields, where the existing fictional-data-only rule still applies. Revoked members cannot read or send messages afterwards.

FERPA disclosure may require signed, dated written consent specifying records, purpose, and recipients: https://studentprivacy.ed.gov/faq/what-must-consent-disclose-education-records-contain . HHS and Education joint guidance explains the distinct handling of school and health records: https://www.hhs.gov/hipaa/for-professionals/special-topics/ferpa-hipaa/index.html . A state-specific consent and record-sharing workflow needs expert review before real data or general free-text clinical messaging.

## Consent planning and message acknowledgment

Every direct conversation asks the sender to acknowledge a coordination-only reminder before choosing and sending a preset message. The server rejects sends without the acknowledgment field. The older unrestricted timeline Message record type is disabled for new entries so it cannot bypass this limit.

The owner can make, view and withdraw permission **drafts** that name a discloser, recipient, record category, purpose and the owner's name. They remain drafts for review, never switch on school or health record sharing, and do not claim to be valid electronic signatures or provider authorizations. Federal FERPA guidance explains that a signed, dated disclosure consent must specify the records, purpose and recipient. HIPAA authorizations have additional requirements, and Arizona has its own medical record law. Review each institution and state's actual workflow before allowing protected details in product messages.
