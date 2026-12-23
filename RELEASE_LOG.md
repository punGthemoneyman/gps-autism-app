# GPS Autism release log

Use one entry per saved Site version. Keep commit, saved version, deployment, and live state separate.

| Date/time (Phoenix) | Site version | Source commit | Release gate | Deployment ID/status | Pilot audience | Known blockers / rollback target |
|---|---:|---|---|---|---|---|
| 2026-10-06 | 84 (baseline inspected) | `c20d21ec5d94272fa0b813a24705aeba50c2e476` | Prior evidence is in the source audit; this turn's gate not yet run | Existing live version confirmed by Sites listing; no new deployment made | Fictional-data beta | Remote source checkout failed in this runtime; no new source was pushed. |
| 2026-10-06 17:43 | Local change set based on 84; not saved as a Site version | Not assigned; archive checkout has no Git history | PASS: 19/19 regression tests; production build passed | Not deployed | No new cohort; existing fictional-data beta only | Remote Site source checkout failed twice; no pushed commit or new version exists. Resume by opening the Site source, applying this change set, rerunning `npm run release:check`, then saving/deploying through Sites. |

## Entry template

| YYYY-MM-DD HH:MM | N | `<full commit SHA>` | PASS / FAIL / BLOCKED + evidence | `<deployment ID>` / status | `<cohort>` | `<blockers>` / rollback to N |
