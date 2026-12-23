# GPS Autism build audit — September 25, 2026

Canonical running project: Sites project `appgprj_6ab2716002bc8191bf25de97c5942c69`, source repository at `git.chatgpt-team.site`. The old GitHub URL has not been reconciled with this repository. The live site is a public beta; use fictional or fully redacted data only.

This combines the user's recent GPS Autism Competitor Watch, App Development Steps, and 6:36 PM Phoenix requests. Conversation retrieval returned summaries, not complete transcripts, so it does not claim verbatim coverage.

## Acceptance gates and journey

1. A newly diagnosed family sees what each service does and why it matters, what evidence to gather, where to apply, the application steps, a progress stage, a date or follow-up, and the next task. Every button confirms its selection, errors are visible, and signed-in progress survives a reload.
2. A guest tries My GPS, Tasks, Resources and Ask GPS with fictional information. A signed-in tester saves a fictional child, reloads, creates a Family workspace and goal; a second account joins with explicit area access and updates progress. The owner checks the timeline and uses Support.
3. A professional caregiver with multiple clients, including Nancy's scenario, sees each client separately. Test unauthorized cross-family reads and writes, revocation, upload/download/delete isolation, and permissions that do not silently grant access to school or medical records.
4. Test each screen and control on phone and desktop, keyboard and screen reader labels, selection states, loading, empty and failure states. Save and reload after edits. Test document opening, download and deletion with fictional files, deadline dates and calendar export.
5. Test official source links and provider records for usable address and tap-to-call where the source actually supplies them. Do not present a quality ranking or comprehensive coverage without validated data.
6. Run route/unit checks, integrated journeys, security/privacy review, and controlled family beta before any real private records or wider launch. Record PASS, FAIL or BLOCKED with evidence; a rendered screen is not proof of a completed service.

## Requirements and present evidence

| Requirement | Current evidence | Next gate |
| --- | --- | --- |
| Application readiness across DDD, child SSI, AHCCCS, ALTCS, school, therapy, counseling, ESA, Medicare | This increment adds official starting links, document preparation prompts, selectable status and application steps inside Tasks. Saved with family state when signed in. | Check agency-specific, age-specific requirements and expiry; connect verified Vault files without exposing private data. |
| First-time and reopenable tutorial for every control | Reopenable searchable button manual exists; this increment describes readiness controls. | Guided first-use overlay, role-specific flows, Back/Next/Skip/Finish and usability testing. |
| Document intelligence and deadlines | Sample Vault and manual dated tasks exist. Families can link an owned sample file to a specific requirement, record supporting evidence and confirm the match. Deleted files are removed from saved match displays. AI review remains conditional on API access. | Test content extraction and suggested matches for screenshots, PDFs and Office files after the API connection; retain human confirmation and security review before real records. |
| Live Ask GPS | Server path exists; credentials/service availability unverified. | Configure service, ground official answers, evaluate accuracy, cost and privacy. |
| Providers, ZIP, maps, contacts, rankings | CMS NPI ZIP search with listed phone/address exists. | Expand vetted directories; validate distance, insurance, waitlist and quality signals. Do not infer best-to-worst from NPI. |
| Funding and covered/sponsored subscription access | Official source links exist, no confirmed payer contract or entitlement. | Research specific eligibility/payment rules; design funded seats, invoices and payer contracts after legal review. |
| Professional, school, therapy, institutional workspace | Family owner sees all three areas; teacher is limited to School, therapist to Therapy, caregiver to Home, and viewer to one chosen area. Server rejects broad and mismatched grants, including previously saved grants when accessed. Ten route tests pass. | Design verified institutional identity and staff roles, recipient-specific disclosures, organization agreements, retention and revocation rules; test with signed-in accounts and institutional privacy counsel before real records. |
| Safety, translation, Our Story, uploads | Sample safety and editable Our Story exist; photo/file paths exist. | Verify each in browser; emergency monitoring, translation quality and real-record protection remain unverified. |
| Competitor watch | Prior conversation named Autism Pathways, InclusiCare, NotAlone, Cubbi, Autism Victory, IEP Compass, BeMe, Disability Pathways, PassAlong, BrightPath, Nova, Autism 360 and Joon. | Recheck current products, prices, capabilities and sources before a comparison or pricing decision. |

No school award, insurance plan or Medicaid program is represented here as having agreed to pay for GPS Autism. No checklist guarantees completeness or eligibility. The app must never label a manually checked document as verified, uploaded, current or accepted without evidence.

## Institution access boundary

These current area labels are a conservative beta boundary, not a legal conclusion. A school employee sees only School records in a family workspace; a therapy member sees only Therapy; a paid caregiver sees only Home. The owner can see all three and grant a viewer one area. A user profile, coordination message, or manually authored note is not an approved channel for protected school or clinical records. A family sharing their own account data does not establish that a school, clinic, or DDD vendor can upload its records.

Before enabling actual institutional records, confirm the specific school's FERPA consent or applicable exception and education record controls; the healthcare organization's HIPAA status, authorization or permitted disclosure, business associate arrangements where applicable, and minimum necessary access; and the DDD vendor's jurisdiction, contract, consent, and confidentiality obligations. Add organization verification, staff identity, client assignment, access expiry, audit export, incident handling, and separate custody/retention rules. Obtain counsel and institution approval per deployment.

## September 25 verification

Ten route tests pass (access isolation, assignment, messages, permission drafts, profile and photo, sample upload and match, state, support, and AI disabled behavior). Production build succeeds. Targeted lint has zero errors and twelve warnings. A guest preview showed evaluation entry points, adding tasks, SSI readiness, and Vault guest controls. Signed-in browser journeys, phone and assistive technology checks, real provider links, external agency workflows, OCR/document content verification, and live AI remain unverified. Do not describe every control as functional or production ready.


## Invitation and dashboard increment

Added private, email-bound seven-day invitations with accept, decline, cancel, replacement, and replay protection. Direct immediate grants are disabled. Each signed-in account can save a dashboard preference, but authorization is determined only by workspace ownership or accepted membership. New accepted members get a matching starting dashboard if no preference exists. Caregiver, teacher, therapist, counselor, family member, administrator, and viewer experiences show only their authorized workspaces and area counts. Family member and administrator access is read-only; administrators do not gain team-management authority. Therapy specialties are descriptive; specialty-specific record partitioning and institutional approval are still pending.

The colorful brain logo with GPS AUTISM lettering is integrated into the header, dashboard, join page, and browser icon.

Validation: eleven automated route tests passed including wrong email, expired, replaced, canceled, replayed invitation, forged role selection, cross-area and cross-family isolation, administrator/family write denial, and access revocation. Guest browser checked logo loading and invitation sign-in return path. Production build passed before final packaging. Full signed-in multi-account browser testing remains for the testers. The full-project TypeScript check has pre-existing unknown-JSON and optional storage-binding errors; no errors were reported for the new team components, join page, team route, or care policy after correcting their types.

Current sign-in is platform Sign in with ChatGPT; standalone email/password and automatic email delivery are not connected. Invitation links can be copied, and invited users can also accept on their dashboard. Use fictional data for this public beta.
