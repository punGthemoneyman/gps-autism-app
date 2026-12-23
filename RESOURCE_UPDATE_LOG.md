# Resource directory update log

## 2026-10-06 — HUD PHA canonical URL follow-up

- HUD now presents `https://www.hud.gov/contactus/public-housing-contacts` as the canonical “Find Your Local Public Housing Agency” page; the prior `/program_offices/public_indian_housing/pha/contacts` address redirects there.
- Updated the shared Public Housing Agency directory link for all 50 states and D.C. to the canonical destination and updated the regression assertion.
- No eligibility, housing-rights, legal, medical, privacy, security, or safety guidance changed.

## 2026-10-06 — HUD PHA directory URL refresh

**Base:** live v83 source, commit `b120bdf`.
**Release status:** validated release candidate prepared for publication after source access recovered.

### Changes and review

- Updated the shared Public Housing Agency directory link for all 50 states and D.C. from HUD's older `/contactus/public-housing-contacts` route to HUD's current `/program_offices/public_indian_housing/pha/contacts` route.
- Confirmed the destination is linked from current HUD state housing pages and is presented by HUD as its “Find Your Local Public Housing Agency” directory. Source reviewed: <https://www.hud.gov/program_offices/public_indian_housing/pha/contacts> (2026-10-06).
- Reviewed HUD state pages for all 50 states and D.C.; checked the current directory targets for NDRN P&A/CAP, ACL DIAL, ABA lawyer referrals, LSC legal aid, HUD state housing pages, resource locator, disability housing information, and housing counseling. This is a link and directory audit, not a claim that each program is available or that the app is legally compliant.
- No authored legal, housing-rights, eligibility, diagnosis, privacy, or safety guidance was changed. No real user data was sent; the live provider lookup smoke test used synthetic ZIP `00000` and state `CA`.

### Verification and publication

- Added a regression assertion that every state/DC resource set uses HUD's current PHA directory URL.
- Corrected two narrow v83 TypeScript mismatches: the evaluation age selector now preserves its defined age-range union, and the routed `video` care-team tab is included in the `GPSApp` input type. Runtime behavior and access controls are unchanged.
- `NODE_PATH=$(npm root -g) node --test scripts/*.cjs`: 47 passed, 0 failed. `pnpm exec tsc --noEmit`: passed. `pnpm run build`: passed. `git diff --check`: passed.
- The Sites source workflow was unavailable during the first attempt, then recovered during the next maintenance check. Publication follows this recorded validation using the exact tested source state.

This log records source changes made on top of the available GPS Autism v66 checkout. It is kept with the source tree so each update can be reviewed and compared in Git.

## 2026-10-05 — nationwide resource directory candidate

**Base:** v66 source, commit `a68ba61` (`Update Site source`).  
**Working branch:** `codex/nationwide-resources-caseload`.  
**Release status:** local candidate only; not published as v67.

### Changes

- Added `lib/us-states.ts` with the 50 states and Washington, D.C., state-code validation, state names, and state IDEA page links.
- Updated `app/api/providers/route.ts` to require a valid state with a five-digit ZIP, query CMS NPPES by both, verify returned addresses match both, and include the selected state plus live query timestamp in the response.
- Updated `app/resource-finder.tsx` to replace Arizona-only resource cards and evaluation steps with federal resource locators, a state selector, state-aware IDEA starting points, and live CMS results with their query time.
- Replaced Arizona-only evaluation guidance in `lib/condition-guide.ts` with state-neutral guidance and national official starting points.
- Updated the user guide and plan description so they describe the state-aware directory accurately.
- Expanded approved interface strings in `lib/translation-catalog.ts` for the changed resource screen. Spanish interface translation still requires the configured Google Cloud Translation key and user consent.
- Expanded NPI search types to include audiology, developmental-behavioral pediatrics, neurology, and behavior analysis, in addition to speech, OT, PT, counseling, psychology, and pediatrics.
- Expanded `scripts/test-stabilization.cjs` to check missing/invalid state rejection, CMS state filtering, timestamps, new taxonomy queries, the complete 51-entry state/DC list, state page construction, and the ten condition guides.

### Freshness behavior and boundaries

- Provider listings are fetched from the CMS NPPES API when a family searches. Results include the query time and retain the existing five-minute HTTP cache. The registry data does not verify licensure, insurance, disability expertise, availability, or quality.
- State Medicaid, IDEA, 211, ACL, SAMHSA, SSA, and HUD entries are links to the current federal source or its state-selection directory. GPS Autism does not copy their benefit rules or claim the link contents were verified by the app at request time.
- All 50 states and D.C. are available in the provider search and location selector. The public federal directories provide state selection; 211 provides ZIP-based local discovery. This is not a curated, completeness-checked listing of every county program or every nonprofit.
- No scheduled crawler, semantic change detector, or owner approval queue is configured in this source candidate. Eligibility and law changes need human review before the app can safely update authored guidance. A recurring check for changed agency pages and a review queue remain engineering work; this log does not present that as already running.
- NUCC states that commercial use of its taxonomy code set requires a license. Obtain the license or replace taxonomy-based filters before a commercial/paid release; details are recorded in `RESOURCE_SOURCE_POLICY.md`.

### Verification

- `NODE_PATH=... node --test scripts/*.cjs`: all 17 test files passed, including the state-aware provider route and state-list tests.
- `pnpm exec tsc --noEmit`: passed.
- `pnpm run lint`: passed with zero errors and 11 warnings in pre-existing, unrelated files; no warning remains in the changed resource files.
- `pnpm run build`: passed and emitted the `/api/providers` route.
- `git diff --check`: passed.
- Browser smoke test: not completed. The cloud browser blocked the local preview URL (`ERR_BLOCKED_BY_CLIENT`), while the shell could not reach the preview server socket. This is an environment restriction; it is not counted as a passing UI test.
- External source review on 2026-10-05: Department of Education IDEA contacts, CMS Medicaid state help, ACL DD Councils, and ACL P&A locator were checked as official source directories.
- Publication check on 2026-10-05: the Sites source helper could not reach its Git remote because the required browser-proxy port 8889 was unavailable. No version save or deployment was attempted. The hosted app remains v66. The authenticated GitHub connector returned zero accessible repositories, so there is no visible GitHub destination for this branch.

## Ongoing source-change procedure

For each future resource update, record the code revision, source owner, source URL, geographic scope, date reviewed, code changes, and test/build outcome here. Keep raw benefits or eligibility rules out of authored copy unless the rule is linked to an official source and reviewed. If a source becomes unavailable, retain the notice and replace it only after checking the responsible agency's current directory.
