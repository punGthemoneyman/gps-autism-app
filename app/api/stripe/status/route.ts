// Keep the original Stripe URL compatible while the UI and future native
// purchase adapters read one provider-neutral entitlement endpoint.
export { GET } from "@/app/api/billing/status/route";
