import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { validateDemoRequest } from "@/lib/demo-request";
import {
  logLeadNotificationFailure,
  sendLeadNotificationEmail,
} from "@/lib/server/lead-notifications";
import { getSupabaseAdminClient } from "@/lib/server/supabase-admin";

const MAX_BODY_BYTES = 16 * 1024;
const MIN_HUMAN_FILL_MS = 1200;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;

const rateBuckets = new Map<string, number[]>();

function getClientKey(request: NextRequest, workEmail?: string): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip =
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const raw = workEmail ? `${ip}:${workEmail}` : ip;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24);
}

function isRateLimited(key: string, now: number): boolean {
  const recent = (rateBuckets.get(key) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS,
  );
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(key, recent);

  if (rateBuckets.size > 2000) {
    const firstKey = rateBuckets.keys().next().value;
    if (firstKey) rateBuckets.delete(firstKey);
  }
  return false;
}

function generateReferenceId(): string {
  const token = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `CW-DEMO-${token}`;
}

export async function POST(request: NextRequest) {
  const now = Date.now();

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, message: "Request payload is too large." },
      { status: 413 },
    );
  }

  const rawText = await request.text();
  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, message: "Request payload is too large." },
      { status: 413 },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const rawObj =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;

  // Honeypot trap: quietly accept bot submissions without persisting or emailing.
  if (
    rawObj &&
    typeof rawObj.companyWebsite === "string" &&
    rawObj.companyWebsite.trim().length > 0
  ) {
    return NextResponse.json(
      {
        ok: true,
        referenceId: generateReferenceId(),
        notificationStatus: "filtered",
        message: "Thank you. Your demo request has been received.",
      },
      { status: 200 },
    );
  }

  // Timing check against automated instant POSTs.
  if (rawObj && typeof rawObj.renderedAt === "number") {
    const elapsed = now - rawObj.renderedAt;
    if (elapsed >= 0 && elapsed < MIN_HUMAN_FILL_MS) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "Submission was received too quickly. Please review your details and submit again.",
        },
        { status: 400 },
      );
    }
  }

  const validation = validateDemoRequest(body);
  if (!validation.valid || !validation.data) {
    return NextResponse.json(
      {
        ok: false,
        message: validation.formError || "Please check your form details.",
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 },
    );
  }

  const ipRateKey = getClientKey(request);
  const emailRateKey = getClientKey(request, validation.data.workEmail);
  if (isRateLimited(ipRateKey, now) || isRateLimited(emailRateKey, now)) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "You have sent several requests recently. Please wait a few minutes before submitting another request.",
      },
      { status: 429, headers: { "Retry-After": "300" } },
    );
  }

  const supabaseAdmin = getSupabaseAdminClient();
  if (!supabaseAdmin) {
    console.error(
      "[demo-request] Lead storage unavailable: missing SUPABASE_SERVICE_ROLE_KEY or Supabase URL.",
    );
    return NextResponse.json(
      {
        ok: false,
        message:
          "Lead capture is not fully configured on the server yet. Please try again later.",
      },
      { status: 503 },
    );
  }

  const referenceId = generateReferenceId();
  const payload = validation.data;
  const submittedAtIso = new Date(now).toISOString();

  // 1. Persist lead in Supabase BEFORE reporting success or sending notifications.
  const { data: savedRow, error: insertError } = await supabaseAdmin
    .from("demo_leads")
    .insert({
      reference_id: referenceId,
      name: payload.name,
      business_name: payload.businessName,
      work_email: payload.workEmail,
      whatsapp_number: payload.whatsappNumber,
      business_type: payload.businessType,
      automation_goal: payload.automationGoal,
      notification_status: "pending",
      notification_attempts: 0,
      lead_status: "new",
    })
    .select("id, reference_id, created_at")
    .single();

  if (insertError || !savedRow) {
    console.error(
      "[demo-request] Failed to persist demo lead in Supabase:",
      insertError?.message || "Unknown insert failure",
    );
    return NextResponse.json(
      {
        ok: false,
        message:
          "We could not save your demo request right now. Please try again shortly.",
      },
      { status: 503 },
    );
  }

  // 2. Deliver notification email to server-configured recipient; retain lead even if email fails.
  const emailResult = await sendLeadNotificationEmail({
    referenceId: savedRow.reference_id,
    name: payload.name,
    businessName: payload.businessName,
    workEmail: payload.workEmail,
    whatsappNumber: payload.whatsappNumber,
    businessType: payload.businessType,
    automationGoal: payload.automationGoal,
    submittedAtIso: savedRow.created_at || submittedAtIso,
  });

  if (emailResult.status !== "sent") {
    logLeadNotificationFailure(
      "demo-request",
      savedRow.reference_id,
      emailResult,
    );
  }

  const notificationSentAt =
    emailResult.status === "sent" ? new Date().toISOString() : null;

  const { error: statusUpdateError } = await supabaseAdmin
    .from("demo_leads")
    .update({
      notification_status: emailResult.status,
      notification_attempts: 1,
      notification_error: emailResult.errorMessage,
      notification_sent_at: notificationSentAt,
      email_provider_id: emailResult.providerId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", savedRow.id);

  if (statusUpdateError) {
    console.warn(
      "[demo-request] Lead saved, but notification status update failed:",
      statusUpdateError.message,
    );
  }

  return NextResponse.json(
    {
      ok: true,
      referenceId: savedRow.reference_id,
      notificationStatus: emailResult.status,
      message:
        emailResult.status === "sent"
          ? "Thank you. Your demo request has been saved and our team has been notified."
          : "Thank you. Your demo request has been saved to our system.",
    },
    { status: 201 },
  );
}
