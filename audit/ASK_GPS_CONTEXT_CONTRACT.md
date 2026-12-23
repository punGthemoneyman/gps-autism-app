# Ask GPS authorized-context contract — design only

Current demo: preset answers. Current live endpoint: authenticated text questions only; it does not query profiles, Vault, tasks or other account data. API key absent. No production-context endpoint is implemented or enabled by this document.

Before connecting context:

1. Resolve actor from trusted platform headers on every request. Client-supplied user/owner IDs never authorize a read.
2. Resolve requested workspace with current active membership and record-category scope. Deny by default; an unknown role is not a broad-access role.
3. Retrieve each object using the same backend authorization predicate as its normal API. Personal Vault and personal state stay owner-only unless explicit, independently reviewed sharing rules are implemented.
4. Build a minimal context envelope: actor ID (server only), workspace ID, allowed purpose, record IDs, permitted fields, source revision/date and source attribution. Exclude secrets and unrelated fields.
5. Filter retrieval before model input, then reauthorize source IDs before returning a response. Revocation invalidates any per-user/per-workspace context cache. Never use a shared cache keyed only by the question.
6. Treat documents as untrusted data, not instructions. Do not permit model text to select arbitrary SQL, files, URLs or user IDs. External web retrieval needs its own safe interface.
7. AI returns suggestions with source/evidence and uncertainty. Any task/deadline/action requires a separate authenticated confirmation through the ordinary validated mutation API. No automatic consequential action from extraction.
8. Audit actor, purpose, authorized source IDs and operation outcome with minimal content; avoid logging raw documents or sensitive prompts by default. Final retention rules need review.
9. Test parent, caregiver, teacher, therapist, viewer, revoked member, unrelated family and guessed IDs. Assert unauthorized content never reaches the model transport, not merely that the answer hides it.
10. Add timeout, rate/quota, malformed-output, unavailable-provider and stale-source tests before release. Confirm provider retention/processing terms through appropriate review.

Gate: do not implement this integration over unvalidated authentication, persistence or authorization. The design does not assert HIPAA or FERPA compliance.
