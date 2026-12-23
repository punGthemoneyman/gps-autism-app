# Translation privacy and security review

**Review status:** Technical safeguards updated; external vendor and legal review remains open.  
**Release:** GPS Autism Version 43 source follow-up.  
**Data rule:** Use fictional or fully redacted information until all release gates below are closed.

## Data flow in the current implementation

1. The signed-in browser observes rendered page text and selected accessibility attributes while Spanish is active.
2. The browser sends eligible strings to the same-origin `POST /api/translate` endpoint. The request contains an English/Spanish target and a bounded list of strings.
3. The server requires an authenticated account, same-origin request, valid schema, and exact membership in `lib/translation-catalog.ts` before any external request.
4. The server calls Google Cloud Translation Basic (v2). The API key is sent in the `x-goog-api-key` header, not the URL.
5. The translation result is returned to the browser and held in an in-memory page cache. This implementation does not persist translations.

## Code safeguards completed

- Replaced unrestricted DOM-text forwarding with an exact allowlist generated from authored GPS Autism application copy. Unknown or personalized text stays in its original language.
- Added server-side allowlist enforcement. A modified browser cannot use this endpoint to translate an arbitrary family record or message.
- The endpoint rejects unauthenticated, cross-origin, oversized, malformed, non-English/Spanish, and non-catalog requests.
- Kept care-team messages as enumerated preset templates with local English/Spanish strings; there is no free-text message content sent to the translation API.
- Added a bilingual, per-browser-session confirmation before any Google translation request. It describes the fixed-copy data flow, states that user content is blocked, and clarifies that the acknowledgement is not permission to transmit records or a compliance determination.
- Moved the Google API key out of the request URL into a server-to-server header to reduce accidental exposure in URL logs.
- Added synthetic-data integration checks for the allowlist, a personalized record-like string rejection, same-origin/authentication, missing key behavior, and URL key handling.
- No translation request bodies are written to application logs in this route. Hosting-provider access/diagnostic logging settings still require owner/provider verification.

## Known limitations

- Only exact strings present in the allowlist are translated. Text with interpolation or user- and record-derived content may remain English. This is intentional until a separately reviewed content-translation design exists.
- An exact dynamic string that happens to equal an authored catalog phrase can pass the allowlist, but only that fixed phrase is sent; arbitrary person-specific text cannot.
- The current integration calls the global Cloud Translation Basic v2 endpoint. It does not provide a configurable processing-region guarantee.
- No live Google request has been made because the production environment has no Google Translation API key configured.
- Application code cannot establish the legal applicability of HIPAA/FERPA or verify Google/vendor contracts, cloud-console logging, account settings, or institutional agreements.

## Required external review and configuration

- Identify GPS Autism's legal role for each consumer, healthcare, and school use case; have qualified privacy counsel assess HIPAA, FERPA, consent, state privacy laws, and required notices/contracts.
- Confirm the applicable Google Cloud Data Processing Addendum and execute a Google Cloud BAA if counsel determines a BAA is required. Confirm the exact service and use are covered before sending regulated data.
- Review the hosting platform, database/file storage, email, billing, analytics, support, and monitoring vendors, including their subprocessors, retention, access, deletion, incident, DPA/BAA, and audit-log terms.
- In the Google Cloud project, restrict the server-side key to Cloud Translation API, apply quotas/budget alerts, least-privilege IAM, and review audit/access settings. Never put the key in browser code or source control.
- Review provider request/diagnostic logs and retention controls. This code review cannot inspect provider-side logs or account settings.
- If data-residency controls are required, replace Basic v2 with an appropriately configured regional Cloud Translation Advanced endpoint and review its storage/location settings first.
- Test the configured service only with synthetic records, inspect actual outbound payloads, and verify roles, access denial, rate/abuse controls, errors, deletion, and incident procedures before any real-data pilot.

## Release gate

Do not remove the fictional-data warning or enable real family, school, or health records until technical tests pass, all applicable vendor agreements and configurations are verified, privacy/security counsel approves the intended processing, and the product notice/consent flow matches that approved use.
