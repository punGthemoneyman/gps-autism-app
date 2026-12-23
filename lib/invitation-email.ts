import { env } from "cloudflare:workers";

type EmailBindings = { RESEND_API_KEY?: string; RESEND_FROM_EMAIL?: string };

export async function sendInvitationEmail(input: { to: string; link: string; expires: number }) {
  const { RESEND_API_KEY: key, RESEND_FROM_EMAIL: from } = env as unknown as EmailBindings;
  if (!key || !from) return false;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: "Invitation to a GPS Autism support team",
        text: `You have been invited to a GPS Autism support team. Open this link to review the invitation and sign in with the invited email:\n\n${input.link}\n\nThis link expires ${new Date(input.expires).toUTCString()}. If you did not expect this invitation, you can ignore this email.`,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
