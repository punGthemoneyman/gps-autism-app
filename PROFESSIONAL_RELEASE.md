# Professional collaboration beta

Implemented: authenticated, persistent Family, School, Therapy and Organization workspaces; scoped members; goals and manually entered progress; dated session notes; workspace messages; owner-controlled grants and revocation; server-generated read/change history; counts limited to visible records.

Family workspaces are separate from organizational planning workspaces. Organization ownership does not grant access to family records. Members must have both site access and a workspace grant. No email is sent by grant creation. Share only fictional records during this beta.

Current roles: owner manages membership; Teacher, Therapist and Caregiver can add records and update goals within granted areas; Viewer is read-only. Areas: Home, School, Therapy or All. There is no clinical credential verification or legal consent certification. The owner confirmation records authorization intent only.

Not implemented: payment processing, finalized pricing, staff invitation acceptance/email, institutional caseload assignment, cross-workspace reports, formal IEP scheduling/compliance automation, clinical assessment, notification delivery, production medical-document readiness, native app distribution. Existing Ask GPS remains a labeled preset demonstration.

Tests: node --test scripts/test-collaboration.cjs scripts/test-support.cjs
These exercise actual route logic against isolated SQLite with mocked identity. Tests cover isolation, scoped reads/writes, owner-only grants, viewer restrictions, goal persistence/history and revocation. They do not replace a production security audit or device/browser acceptance testing.

Try it: open Family & care team from the navigation (menu on mobile). Create a fictional Family workspace, add Home/School/Therapy goals, record sessions and update progress. Review history. Access grants will only become usable after the selected member separately receives site access.
