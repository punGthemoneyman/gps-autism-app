import { z } from "zod";
import { env } from "cloudflare:workers";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { isApprovedTranslationText } from "@/lib/translation-catalog";
import { appLanguageCodes } from "@/lib/app-languages";

const input = z.object({
  texts: z.array(z.string().max(8000)).min(1).max(100),
  source: z.enum(appLanguageCodes).optional(),
  target: z.enum(appLanguageCodes),
}).strict();

export async function POST(request: Request) {
  const user = await profileIdentity();
  if (!user) return profileJson({ error: "Sign in to use translation." }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  const raw = await request.text();
  if (raw.length > 48_000) return profileJson({ error: "This translation batch is too large." }, 413);
  let parsed;
  try { parsed = input.safeParse(JSON.parse(raw)); } catch { return profileJson({ error: "Invalid translation request." }, 400); }
  if (!parsed.success) return profileJson({ error: "Choose one of the supported app languages and provide up to 100 text items." }, 400);
  const { texts, source, target } = parsed.data;
  if (texts.some(text => !isApprovedTranslationText(text))) {
    return profileJson({ error: "Only approved GPS Autism interface text can be translated. Record and message content is not accepted." }, 400);
  }
  if (source === target) return profileJson({ translations: texts });
  const apiKey = (env as typeof env & { GOOGLE_TRANSLATE_API_KEY?: string }).GOOGLE_TRANSLATE_API_KEY;
  if (!apiKey) return profileJson({ error: "Google Cloud Translation is not configured yet." }, 503);
  try {
    const response = await fetch("https://translation.googleapis.com/language/translate/v2", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ q: texts, ...(source ? { source } : {}), target, format: "text" }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) return profileJson({ error: "Translation is temporarily unavailable." }, response.status === 429 ? 429 : 502);
    const result = await response.json() as { data?: { translations?: Array<{ translatedText?: string }> } };
    const translations = result.data?.translations?.map(item => item.translatedText);
    if (!translations || translations.length !== texts.length || translations.some(item => typeof item !== "string")) {
      return profileJson({ error: "Translation returned an incomplete result." }, 502);
    }
    return profileJson({ translations });
  } catch {
    return profileJson({ error: "Translation is temporarily unavailable. Your original text is unchanged." }, 503);
  }
}
