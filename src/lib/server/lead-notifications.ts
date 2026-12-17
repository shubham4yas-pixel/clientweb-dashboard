/**
 * Server-only email delivery helper for ClientWeb demo request notifications.
 * Reads recipient and provider credentials strictly from server environment
 * variables (`RESEND_API_KEY`, `DEMO_NOTIFICATION_EMAIL`, `RESEND_FROM_EMAIL`).
 */

export interface LeadEmailPayload {
  referenceId: string;
  name: string;
  businessName: string;
  workEmail: string;
  whatsappNumber: string | null;
  businessType: string;
  automationGoal: string;
  submittedAtIso: string;
}

export interface LeadNotificationResult {
  status: "sent" | "failed" | "not_configured";
  providerId: string | null;
  errorMessage: string | null;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatReadableTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const utc = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "UTC",
  }).format(date);

  const ist = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);

  return `${ist} IST (${utc} UTC)`;
}

export async function sendLeadNotificationEmail(
  lead: LeadEmailPayload,
): Promise<LeadNotificationResult> {
  if (typeof window !== "undefined") {
    throw new Error("lead-notifications must only run on the server.");
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const recipientEmail = process.env.DEMO_NOTIFICATION_EMAIL?.trim() ?? "";
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "ClientWeb <onboarding@resend.dev>";

  if (
    !resendApiKey ||
    !recipientEmail ||
    !SIMPLE_EMAIL_REGEX.test(recipientEmail)
  ) {
    return {
      status: "not_configured",
      providerId: null,
      errorMessage:
        "Email notification environment variables (RESEND_API_KEY / DEMO_NOTIFICATION_EMAIL) are not configured.",
    };
  }

  const readableDate = formatReadableTimestamp(lead.submittedAtIso);
  const subject = `New ClientWeb Demo Request — ${lead.businessName}`;
  const whatsappDisplay = lead.whatsappNumber || "Not provided";

  const textBody = [
    `New ClientWeb Demo Request (${lead.referenceId})`,
    "",
    `Submitted At: ${readableDate}`,
    `Name: ${lead.name}`,
    `Business Name: ${lead.businessName}`,
    `Work Email: ${lead.workEmail}`,
    `WhatsApp Number: ${whatsappDisplay}`,
    `Business Type: ${lead.businessType}`,
    "",
    "Automation Requirements:",
    lead.automationGoal,
  ].join("\n");

  const htmlBody = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #f8fafc;">
    <div style="background-color: #0b1b3d; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0;">
      <p style="margin: 0; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #93c5fd; font-weight: 600;">ClientWeb Lead Alert</p>
      <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 600;">New ClientWeb Demo Request</h1>
    </div>
    <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px; padding: 24px;">
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 8px 0; color: #64748b; width: 165px;">Reference ID</td>
          <td style="padding: 8px 0; font-family: monospace; font-weight: 600;">${escapeHtml(lead.referenceId)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #64748b;">Submitted At</td>
          <td style="padding: 8px 0;">${escapeHtml(readableDate)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #64748b;">Contact Name</td>
          <td style="padding: 8px 0; font-weight: 600;">${escapeHtml(lead.name)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #64748b;">Business Name</td>
          <td style="padding: 8px 0; font-weight: 600;">${escapeHtml(lead.businessName)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #64748b;">Work Email</td>
          <td style="padding: 8px 0;"><a href="mailto:${escapeHtml(lead.workEmail)}" style="color: #2563eb; text-decoration: none;">${escapeHtml(lead.workEmail)}</a></td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #64748b;">WhatsApp Number</td>
          <td style="padding: 8px 0;">${escapeHtml(whatsappDisplay)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #64748b;">Business Type</td>
          <td style="padding: 8px 0;">${escapeHtml(lead.businessType)}</td>
        </tr>
      </table>

      <div style="margin-top: 20px; padding: 16px; border-radius: 10px; background-color: #f1f5f9; border: 1px solid #e2e8f0;">
        <p style="margin: 0 0 8px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #475569;">What They Want to Automate</p>
        <p style="margin: 0; font-size: 14px; line-height: 1.55; white-space: pre-wrap;">${escapeHtml(lead.automationGoal)}</p>
      </div>
    </div>
  </div>`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        from: fromEmail,
        to: [recipientEmail],
        reply_to: lead.workEmail,
        subject,
        html: htmlBody,
        text: textBody,
      }),
    });

    const data = (await response.json().catch(() => null)) as {
      id?: string;
      message?: string;
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      const msg =
        data?.message ||
        data?.error?.message ||
        `Email provider rejected request (HTTP ${response.status}).`;
      return {
        status: "failed",
        providerId: null,
        errorMessage: msg.slice(0, 400),
      };
    }

    return {
      status: "sent",
      providerId: data?.id ? String(data.id) : null,
      errorMessage: null,
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "Email provider request timed out."
        : "Network error while sending notification email.";
    return {
      status: "failed",
      providerId: null,
      errorMessage: message,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Emits a structured, PII-free server error log when demo lead email delivery
 * fails or Resend environment configuration is incomplete.
 */
export function logLeadNotificationFailure(
  context: "demo-request" | "manual-retry",
  referenceId: string,
  result: LeadNotificationResult,
): void {
  if (result.status === "sent") {
    return;
  }

  console.error(
    JSON.stringify({
      event: "demo_lead_notification_failed",
      context,
      referenceId,
      notificationStatus: result.status,
      reason: result.errorMessage ?? "Unknown email notification failure.",
    }),
  );
}
