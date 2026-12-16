/**
 * Shared validation and types for ClientWeb demo & contact requests.
 */

export const DEMO_BUSINESS_TYPES = [
  "E-commerce & D2C",
  "Retail Store",
  "Restaurant / Cafe",
  "Service Business",
  "Clinic / Healthcare",
  "Hospitality",
  "Real Estate",
  "Other",
] as const;

export type DemoBusinessType = (typeof DEMO_BUSINESS_TYPES)[number];

export type DemoRequestField =
  | "name"
  | "businessName"
  | "workEmail"
  | "whatsappNumber"
  | "businessType"
  | "automationGoal";

export interface DemoRequestInput {
  name: string;
  businessName: string;
  workEmail: string;
  whatsappNumber?: string;
  businessType: string;
  automationGoal: string;
  companyWebsite?: string; // Honeypot field
  renderedAt?: number;
}

export interface DemoRequestValidationResult {
  valid: boolean;
  data?: {
    name: string;
    businessName: string;
    workEmail: string;
    whatsappNumber: string | null;
    businessType: string;
    automationGoal: string;
  };
  fieldErrors: Partial<Record<DemoRequestField, string>>;
  formError?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^[+\d()\s-]{7,24}$/;

function sanitizeSingleLine(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}

function sanitizeMultiline(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

export function validateDemoRequest(
  raw: unknown,
): DemoRequestValidationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      valid: false,
      fieldErrors: {},
      formError: "Invalid request payload.",
    };
  }

  const input = raw as Record<string, unknown>;
  const fieldErrors: Partial<Record<DemoRequestField, string>> = {};

  const name = sanitizeSingleLine(input.name);
  const businessName = sanitizeSingleLine(input.businessName);
  const workEmail = sanitizeSingleLine(input.workEmail).toLowerCase();
  const rawWhatsapp = sanitizeSingleLine(input.whatsappNumber);
  const businessType = sanitizeSingleLine(input.businessType);
  const automationGoal = sanitizeMultiline(input.automationGoal);

  if (name.length < 2 || name.length > 80) {
    fieldErrors.name = "Please enter your name (2–80 characters).";
  }

  if (businessName.length < 2 || businessName.length > 100) {
    fieldErrors.businessName =
      "Please enter your business name (2–100 characters).";
  }

  if (!workEmail || workEmail.length > 160 || !EMAIL_REGEX.test(workEmail)) {
    fieldErrors.workEmail = "Please enter a valid work email address.";
  }

  let normalizedWhatsapp: string | null = null;
  if (rawWhatsapp.length > 0) {
    const digitCount = rawWhatsapp.replace(/\D/g, "").length;
    if (
      !PHONE_CHARS_REGEX.test(rawWhatsapp) ||
      digitCount < 7 ||
      digitCount > 15
    ) {
      fieldErrors.whatsappNumber =
        "Enter a valid phone number with country code (7–15 digits) or leave blank.";
    } else {
      normalizedWhatsapp = rawWhatsapp;
    }
  }

  if (
    !businessType ||
    !(DEMO_BUSINESS_TYPES as readonly string[]).includes(businessType)
  ) {
    fieldErrors.businessType = "Please select your business category.";
  }

  if (automationGoal.length < 15 || automationGoal.length > 1000) {
    fieldErrors.automationGoal =
      "Please share 15–1000 characters about what you would like to automate.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      fieldErrors,
      formError: "Please review the highlighted fields below.",
    };
  }

  return {
    valid: true,
    fieldErrors: {},
    data: {
      name,
      businessName,
      workEmail,
      whatsappNumber: normalizedWhatsapp,
      businessType,
      automationGoal,
    },
  };
}
