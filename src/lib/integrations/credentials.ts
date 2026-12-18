import crypto from "node:crypto";
import type {
  EncryptedCredentialPayload,
  IntegrationConnectionSummary,
  PlaintextCredentialBundle,
} from "./types";

const AES_ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_BYTES = 32;

function assertServerContext(): void {
  if (typeof window !== "undefined") {
    throw new Error(
      "Integration credential encryption must execute strictly on the server.",
    );
  }
}

/**
 * Resolves a 32-byte encryption key from `INTEGRATION_ENCRYPTION_KEY`
 * (64-char hex or base64 encoding 32 bytes). Fails closed when unset or malformed.
 */
export function resolveEncryptionKeyBytes(
  rawKey: string | undefined = process.env.INTEGRATION_ENCRYPTION_KEY,
): Buffer {
  assertServerContext();

  const trimmed = typeof rawKey === "string" ? rawKey.trim() : "";
  if (!trimmed) {
    throw new Error(
      "Missing INTEGRATION_ENCRYPTION_KEY environment variable. Credential encryption fails closed.",
    );
  }

  let keyBuffer: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    keyBuffer = Buffer.from(trimmed, "hex");
  } else {
    keyBuffer = Buffer.from(trimmed, "base64");
  }

  if (keyBuffer.length !== KEY_BYTES) {
    throw new Error(
      "Invalid INTEGRATION_ENCRYPTION_KEY length. Expected 32 bytes (64 hex chars or 32-byte base64).",
    );
  }

  return keyBuffer;
}

/**
 * Encrypts a provider credential bundle with AES-256-GCM authenticated encryption,
 * bound to `(clientId, connectionId)` via Additional Authenticated Data (AAD)
 * so ciphertext cannot be replayed across tenants or connections.
 */
export function encryptCredentialBundle(params: {
  bundle: PlaintextCredentialBundle;
  clientId: string;
  connectionId: string;
  keyVersion?: number;
  rawKey?: string;
}): EncryptedCredentialPayload {
  assertServerContext();

  const key = resolveEncryptionKeyBytes(params.rawKey);
  const iv = crypto.randomBytes(IV_BYTES);
  const aad = Buffer.from(`${params.clientId}:${params.connectionId}`, "utf8");
  const plaintext = JSON.stringify(params.bundle);

  const cipher = crypto.createCipheriv(AES_ALGORITHM, key, iv);
  cipher.setAAD(aad);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  const primarySecret =
    params.bundle.accessToken ??
    params.bundle.apiKey ??
    params.bundle.webhookSecret ??
    "";
  const fingerprintLast4 =
    primarySecret.length >= 4 ? primarySecret.slice(-4) : undefined;

  return {
    algorithm: AES_ALGORITHM,
    keyVersion: params.keyVersion ?? 1,
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    ciphertext: encrypted.toString("base64"),
    fingerprintLast4,
  };
}

/**
 * Decrypts a server-only credential payload and verifies tenant+connection AAD binding.
 */
export function decryptCredentialBundle(params: {
  payload: EncryptedCredentialPayload;
  clientId: string;
  connectionId: string;
  rawKey?: string;
}): PlaintextCredentialBundle {
  assertServerContext();

  const key = resolveEncryptionKeyBytes(params.rawKey);
  const iv = Buffer.from(params.payload.iv, "base64");
  const authTag = Buffer.from(params.payload.authTag, "base64");
  const ciphertext = Buffer.from(params.payload.ciphertext, "base64");
  const aad = Buffer.from(`${params.clientId}:${params.connectionId}`, "utf8");

  const decipher = crypto.createDecipheriv(AES_ALGORITHM, key, iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return JSON.parse(decrypted.toString("utf8")) as PlaintextCredentialBundle;
}

/**
 * Ensures any summary object sent across the RSC / API boundary never exposes
 * secret-like keys or sensitive metadata.
 */
export function sanitizeIntegrationConnectionSummary(
  summary: IntegrationConnectionSummary,
): IntegrationConnectionSummary {
  return {
    connectionId: summary.connectionId,
    clientId: summary.clientId,
    provider: summary.provider,
    displayName: summary.displayName,
    category: summary.category,
    implementationStage: summary.implementationStage,
    status: summary.status,
    healthState: summary.healthState,
    externalAccountId: summary.externalAccountId,
    scopes: [...summary.scopes],
    lastSyncAt: summary.lastSyncAt,
    lastWebhookAt: summary.lastWebhookAt,
    lastErrorCode: summary.lastErrorCode,
    lastErrorSummary: summary.lastErrorSummary,
    consecutiveFailures: summary.consecutiveFailures,
    capabilities: { ...summary.capabilities },
  };
}
