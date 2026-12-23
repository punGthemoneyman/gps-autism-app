import { env } from "cloudflare:workers";
import { emailConfigured } from "@/lib/email-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const bindings = env as typeof env & {
    OPENAI_API_KEY?: string;
    GOOGLE_TRANSLATE_API_KEY?: string;
    EMAIL_CODE_SECRET?: string;
    RESEND_API_KEY?: string;
    RESEND_FROM_EMAIL?: string;
    LIVEKIT_URL?: string;
    LIVEKIT_API_KEY?: string;
    LIVEKIT_API_SECRET?: string;
  };
  return Response.json({
    checkedAt: new Date().toISOString(),
    features: {
      askGps: Boolean(bindings.OPENAI_API_KEY),
      documentReview: Boolean(bindings.OPENAI_API_KEY),
      translation: Boolean(bindings.GOOGLE_TRANSLATE_API_KEY),
      emailSignIn: emailConfigured(),
      videoMeetings: Boolean(bindings.LIVEKIT_URL && bindings.LIVEKIT_API_KEY && bindings.LIVEKIT_API_SECRET),
      cmsProviderSearch: true,
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
