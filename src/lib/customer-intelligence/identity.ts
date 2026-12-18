import type {
  CustomerChannelType,
  CustomerIdentityLink,
  CustomerIdentityType,
  UnifiedCustomerProfile,
} from "./types";

export class TenantIsolationError extends Error {
  constructor(message = "Cross-tenant customer identity operation blocked.") {
    super(message);
    this.name = "TenantIsolationError";
  }
}

export interface IdentityCandidate {
  identityType: CustomerIdentityType;
  rawValue: string;
  provider: CustomerChannelType;
  verified?: boolean;
}

export interface IncomingChannelCustomerSignal {
  clientId: string;
  provider: CustomerChannelType;
  displayName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  waId?: string | null;
  phone?: string | null;
  email?: string | null;
  externalCustomerId?: string | null;
  externalIdentityType?: Extract<
    CustomerIdentityType,
    | "shopify_customer_id"
    | "klaviyo_profile_id"
    | "bitespeed_contact_id"
    | "external_id"
  >;
  observedAtIso: string;
}

/**
 * Normalizes WhatsApp IDs into raw digits (e.g. "+91 98765-43210" -> "919876543210").
 */
export function normalizeWaId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return digits;
}

/**
 * Normalizes phone numbers into canonical E.164 format (`+<digits>`).
 */
export function normalizePhoneE164(
  raw: string | null | undefined,
): string | null {
  const digits = normalizeWaId(raw);
  return digits ? `+${digits}` : null;
}

/**
 * Normalizes email addresses for deterministic case-insensitive matching.
 */
export function normalizeEmail(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || !trimmed.includes("@") || trimmed.length > 320) {
    return null;
  }
  return trimmed;
}

export function normalizeExternalId(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 255) return null;
  return trimmed;
}

export function normalizeIdentityValue(
  identityType: CustomerIdentityType,
  rawValue: string | null | undefined,
): string | null {
  switch (identityType) {
    case "whatsapp_wa_id":
      return normalizeWaId(rawValue);
    case "phone_e164":
      return normalizePhoneE164(rawValue);
    case "email":
      return normalizeEmail(rawValue);
    case "shopify_customer_id":
    case "klaviyo_profile_id":
    case "bitespeed_contact_id":
    case "external_id":
      return normalizeExternalId(rawValue);
    default:
      return null;
  }
}

export function buildTenantIdentityKey(
  clientId: string,
  identityType: CustomerIdentityType,
  normalizedValue: string,
): string {
  return `${clientId}::${identityType}::${normalizedValue}`;
}

export function extractNormalizedCandidates(
  signal: IncomingChannelCustomerSignal,
): Array<IdentityCandidate & { normalizedValue: string }> {
  const candidates: Array<IdentityCandidate & { normalizedValue: string }> = [];
  const seen = new Set<string>();

  const pushIfValid = (
    identityType: CustomerIdentityType,
    rawValue: string | null | undefined,
    verified = false,
  ) => {
    const normalizedValue = normalizeIdentityValue(identityType, rawValue);
    if (!normalizedValue) return;
    const key = `${identityType}:${normalizedValue}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({
      identityType,
      rawValue: rawValue?.trim() ?? normalizedValue,
      normalizedValue,
      provider: signal.provider,
      verified,
    });
  };

  const waNormalized = normalizeWaId(signal.waId);
  if (waNormalized) {
    pushIfValid("whatsapp_wa_id", waNormalized, signal.provider === "whatsapp");
    pushIfValid("phone_e164", `+${waNormalized}`, signal.provider === "whatsapp");
  }

  const phoneNormalized = normalizePhoneE164(signal.phone);
  if (phoneNormalized) {
    pushIfValid("phone_e164", phoneNormalized, false);
    // Also index digit form so WhatsApp wa_id and +E.164 phone resolve to the same person.
    pushIfValid("whatsapp_wa_id", phoneNormalized.slice(1), false);
  }

  if (signal.email) {
    pushIfValid("email", signal.email, true);
  }

  if (signal.externalCustomerId && signal.externalIdentityType) {
    pushIfValid(signal.externalIdentityType, signal.externalCustomerId, true);
  }

  return candidates;
}

/**
 * Deterministic cross-channel identity resolution within a single tenant (`clientId`).
 * Prevents duplicate customer creation when the same customer appears through
 * WhatsApp, Shopify, Klaviyo, or BiteSpeed, while strictly rejecting cross-tenant mixing.
 */
export function resolveOrLinkCustomerProfile(params: {
  clientId: string;
  existingProfiles: UnifiedCustomerProfile[];
  signal: IncomingChannelCustomerSignal;
}): {
  action: "linked_existing" | "created_new";
  profile: UnifiedCustomerProfile;
  profiles: UnifiedCustomerProfile[];
  addedIdentities: CustomerIdentityLink[];
} {
  const targetClientId = params.clientId.trim();
  if (!targetClientId || params.signal.clientId.trim() !== targetClientId) {
    throw new TenantIsolationError(
      "Cannot resolve customer identity across different workspace tenants.",
    );
  }

  for (const existing of params.existingProfiles) {
    if (existing.clientId !== targetClientId) {
      throw new TenantIsolationError(
        "Existing profile collection contains a foreign tenant record.",
      );
    }
  }

  const candidates = extractNormalizedCandidates(params.signal);

  let matchedIndex = -1;
  for (let i = 0; i < params.existingProfiles.length; i += 1) {
    const profile = params.existingProfiles[i];
    const hasMatch = candidates.some((candidate) =>
      profile.identities.some(
        (existingId) =>
          existingId.clientId === targetClientId &&
          existingId.identityType === candidate.identityType &&
          existingId.normalizedValue === candidate.normalizedValue,
      ),
    );
    if (hasMatch) {
      matchedIndex = i;
      break;
    }
  }

  if (matchedIndex !== -1) {
    const current = params.existingProfiles[matchedIndex];
    const addedIdentities: CustomerIdentityLink[] = [];
    const updatedIdentities = current.identities.map((idLink) => ({
      ...idLink,
    }));

    for (const candidate of candidates) {
      const existing = updatedIdentities.find(
        (idLink) =>
          idLink.identityType === candidate.identityType &&
          idLink.normalizedValue === candidate.normalizedValue,
      );
      if (existing) {
        existing.lastSeenAt = params.signal.observedAtIso;
        if (candidate.verified) existing.verified = true;
      } else {
        const createdLink: CustomerIdentityLink = {
          id: `${current.profileId}:${candidate.identityType}:${candidate.normalizedValue}`,
          clientId: targetClientId,
          customerProfileId: current.profileId,
          identityType: candidate.identityType,
          normalizedValue: candidate.normalizedValue,
          rawValue: candidate.rawValue,
          provider: candidate.provider,
          verified: Boolean(candidate.verified),
          confidence: "deterministic",
          firstSeenAt: params.signal.observedAtIso,
          lastSeenAt: params.signal.observedAtIso,
        };
        updatedIdentities.push(createdLink);
        addedIdentities.push(createdLink);
      }
    }

    const updatedChannels = current.channels.includes(params.signal.provider)
      ? current.channels
      : [...current.channels, params.signal.provider];

    const emailCandidate = candidates.find((c) => c.identityType === "email");
    const phoneCandidate = candidates.find(
      (c) => c.identityType === "phone_e164",
    );
    const waCandidate = candidates.find(
      (c) => c.identityType === "whatsapp_wa_id",
    );

    const updatedProfile: UnifiedCustomerProfile = {
      ...current,
      contact: {
        ...current.contact,
        displayName:
          current.contact.displayName ?? params.signal.displayName?.trim() ?? null,
        firstName:
          current.contact.firstName ?? params.signal.firstName?.trim() ?? null,
        lastName:
          current.contact.lastName ?? params.signal.lastName?.trim() ?? null,
        primaryEmail:
          current.contact.primaryEmail ?? emailCandidate?.normalizedValue ?? null,
        primaryPhoneE164:
          current.contact.primaryPhoneE164 ??
          phoneCandidate?.normalizedValue ??
          null,
        whatsappWaId:
          current.contact.whatsappWaId ?? waCandidate?.normalizedValue ?? null,
      },
      identities: updatedIdentities,
      channels: updatedChannels,
    };

    const nextProfiles = [...params.existingProfiles];
    nextProfiles[matchedIndex] = updatedProfile;

    return {
      action: "linked_existing",
      profile: updatedProfile,
      profiles: nextProfiles,
      addedIdentities,
    };
  }

  const primarySeed =
    candidates[0]?.normalizedValue ??
    `${params.signal.provider}:${params.signal.observedAtIso}`;
  const profileId = `prof:${targetClientId}:${primarySeed}`;

  const emailCandidate = candidates.find((c) => c.identityType === "email");
  const phoneCandidate = candidates.find((c) => c.identityType === "phone_e164");
  const waCandidate = candidates.find(
    (c) => c.identityType === "whatsapp_wa_id",
  );

  const newIdentities: CustomerIdentityLink[] = candidates.map((candidate) => ({
    id: `${profileId}:${candidate.identityType}:${candidate.normalizedValue}`,
    clientId: targetClientId,
    customerProfileId: profileId,
    identityType: candidate.identityType,
    normalizedValue: candidate.normalizedValue,
    rawValue: candidate.rawValue,
    provider: candidate.provider,
    verified: Boolean(candidate.verified),
    confidence: "deterministic",
    firstSeenAt: params.signal.observedAtIso,
    lastSeenAt: params.signal.observedAtIso,
  }));

  const newProfile: UnifiedCustomerProfile = {
    profileId,
    clientId: targetClientId,
    contact: {
      displayName: params.signal.displayName?.trim() ?? null,
      firstName: params.signal.firstName?.trim() ?? null,
      lastName: params.signal.lastName?.trim() ?? null,
      primaryPhoneE164: phoneCandidate?.normalizedValue ?? null,
      whatsappWaId: waCandidate?.normalizedValue ?? null,
      primaryEmail: emailCandidate?.normalizedValue ?? null,
      locale: null,
      timezone: null,
    },
    identities: newIdentities,
    channels: [params.signal.provider],
    conversations: [],
    preferences: [],
    memorySummary: null,
    rawMemoryText: null,
    metadataEntries: [],
    events: [],
    purchaseHistory: null,
    segments: [],
    engagement: {
      totalInteractions: 0,
      inboundCount: 0,
      outboundCount: 0,
      firstInteractionAt: params.signal.observedAtIso,
      lastInteractionAt: params.signal.observedAtIso,
      recencyDays: 0,
      responsePreference: null,
    },
    memoryUpdatedAt: null,
  };

  return {
    action: "created_new",
    profile: newProfile,
    profiles: [...params.existingProfiles, newProfile],
    addedIdentities: newIdentities,
  };
}
