import { appUrl, emailConfig } from "@/lib/config";

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendEmailResult {
  delivered: boolean;
  /** Present when the message could not be delivered, for logging. */
  reason?: string;
}

/**
 * Minimal transactional email sender.
 *
 * Only one provider is wired up (Resend) because the product only needs password
 * resets today. When no key is configured the message is written to the server
 * log instead of pretending to send — the API response stays deliberately vague
 * so it never reveals whether an address is registered.
 */
export async function sendEmail({ to, subject, html, text }: SendEmailInput): Promise<SendEmailResult> {
  if (!emailConfig.enabled) {
    console.warn(
      `[email] RESEND_API_KEY is not set. ${subject} for ${to} was not delivered. Body: ${text}`
    );
    return { delivered: false, reason: "email_not_configured" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${emailConfig.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: emailConfig.from, to: [to], subject, html, text }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`[email] Resend rejected the message (${response.status}): ${detail.slice(0, 300)}`);
      return { delivered: false, reason: `provider_${response.status}` };
    }

    return { delivered: true };
  } catch (error) {
    console.error("[email] delivery failed:", error instanceof Error ? error.message : error);
    return { delivered: false, reason: "network_error" };
  }
}

export function passwordResetEmail(displayName: string, token: string) {
  const link = `${appUrl}/auth?mode=reset&token=${encodeURIComponent(token)}`;
  const text = [
    `Hi ${displayName},`,
    "",
    "Use the link below to choose a new Touchline password. It expires in 30 minutes and can only be used once.",
    "",
    link,
    "",
    "If you did not ask for this, you can ignore this email — your password stays unchanged.",
  ].join("\n");

  const html = `<!doctype html>
<html><body style="margin:0;padding:32px;background:#0B0F0E;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#F1F5F3">
  <div style="max-width:520px;margin:0 auto;background:#111716;border:1px solid #26312C;border-radius:20px;padding:32px">
    <p style="margin:0 0 8px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#C8F23C;font-weight:700">Touchline</p>
    <h1 style="margin:0 0 16px;font-size:26px;line-height:1.15">Reset your password</h1>
    <p style="margin:0 0 20px;color:#B9C5BF;line-height:1.6">Hi ${displayName}, choose a new password using the button below. The link expires in 30 minutes and can only be used once.</p>
    <p style="margin:0 0 24px"><a href="${link}" style="display:inline-block;background:#C8F23C;color:#0B0F0E;font-weight:800;text-decoration:none;padding:14px 24px;border-radius:999px">Choose a new password</a></p>
    <p style="margin:0;color:#8A9892;font-size:13px;line-height:1.6">If you did not ask for this, you can ignore this email — your password stays unchanged.</p>
  </div>
</body></html>`;

  return { subject: "Reset your Touchline password", html, text, link };
}
