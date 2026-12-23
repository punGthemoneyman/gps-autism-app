export const legalControls = [
  { key: "service-scope", label: "Service model and HIPAA boundary", description: "Document whether GPS Autism acts directly for consumers or on behalf of a covered entity; assess covered-entity/business-associate status and execute required agreements before partner data flows." },
  { key: "health-breach", label: "FTC Health Breach Notification Rule", description: "Map identifiable health data sources, recipients and vendors; determine HBNR coverage and maintain a response path for consumer, FTC and any required media notices." },
  { key: "children", label: "Children, COPPA and parental authority", description: "Review age scope, child-directed features, parent notice/consent, verifiable parental consent, retention and rights; include the 2025 COPPA amendments and state child-privacy rules." },
  { key: "state-privacy", label: "State privacy and consumer health data", description: "For each state, assess coverage thresholds, sensitive/health data rules, privacy notices, consent, access/correction/deletion, opt-out, appeal and universal opt-out duties." },
  { key: "state-breach", label: "State breach-notice requirements", description: "For each state, record covered data/people, regulator and consumer notice triggers, timing, content, thresholds and any AG/credit-bureau notice; use the earliest applicable deadline in an incident." },
  { key: "data-governance", label: "Data inventory, retention and rights", description: "Maintain an accurate data-flow map, purpose and minimization rules, retention/deletion schedule, consent records, access boundaries, and tested account/data-rights workflows." },
  { key: "vendors-security", label: "Vendor security and contracts", description: "Inventory hosting, AI, translation, email, analytics and other processors; review security, breach notice, deletion, subprocessors, data location and contract terms; restrict sensitive data sharing." },
  { key: "education-records", label: "School and early-intervention records", description: "Before serving schools or agencies, assess FERPA and IDEA confidentiality, role/access limits, parent authority, direct control, record-return/deletion and required agreements." },
  { key: "accessibility", label: "Accessibility obligations", description: "Test keyboard, screen reader, zoom, contrast, captions and accessible documents. Assess ADA Title III exposure and additional Section 504/ADA Title II duties for public-sector arrangements." },
  { key: "medical-claims", label: "Medical-device boundary and health claims", description: "Review each Ask GPS and evaluation feature and all marketing claims against FDA digital-health policy; keep non-diagnostic scope clear unless regulatory review authorizes changes." },
  { key: "community-safety", label: "Community, safety and user reports", description: "Review moderation, abuse reporting, account blocks, crisis routing, subpoenas/preservation and any state-specific mandatory-reporting duties; define trained human escalation and response times." },
  { key: "incident-readiness", label: "Incident response and legal change control", description: "Maintain a named incident lead, 24/7 escalation path, state/federal notice playbooks, evidence preservation, tabletop exercises, statutory-source monitoring and counsel review dates." },
] as const;

export type LegalControlKey = (typeof legalControls)[number]["key"];
export type LegalReviewStatus = "needs-review" | "applicable" | "not-applicable" | "blocked";

export function isLegalControlKey(value: string): value is LegalControlKey {
  return legalControls.some((control) => control.key === value);
}
