import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return { url: "virtual:next-server", shortCircuit: true };
    }
    if (specifier === "next/cache") {
      return { url: "virtual:next-cache", shortCircuit: true };
    }
    if (specifier === "next/headers") {
      return { url: "virtual:next-headers", shortCircuit: true };
    }
    if (specifier === "next/navigation") {
      return { url: "virtual:next-navigation", shortCircuit: true };
    }
    if (specifier === "@supabase/ssr" || specifier === "@supabase/supabase-js") {
      return { url: "virtual:supabase", shortCircuit: true };
    }

    if (specifier.startsWith("@/")) {
      const base = path.join(projectRoot, "src", specifier.slice(2));
      for (const candidate of [base, `${base}.ts`, `${base}.tsx`]) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
        }
      }
    }

    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      if (!fs.existsSync(base)) {
        for (const ext of [".ts", ".tsx"]) {
          if (fs.existsSync(`${base}${ext}`)) {
            return { url: pathToFileURL(`${base}${ext}`).href, shortCircuit: true };
          }
        }
      }
    }

    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "virtual:next-server") {
      return {
        format: "module",
        source: "export async function connection() {}",
        shortCircuit: true,
      };
    }
    if (url === "virtual:next-cache") {
      return {
        format: "module",
        source: "export function revalidatePath() {}",
        shortCircuit: true,
      };
    }
    if (url === "virtual:next-headers") {
      return {
        format: "module",
        source:
          "export async function cookies() { return { getAll: () => [], get: () => undefined, set() {} }; }",
        shortCircuit: true,
      };
    }
    if (url === "virtual:next-navigation") {
      return {
        format: "module",
        source:
          "export function redirect(u) { throw new Error(`REDIRECT:${u}`); }",
        shortCircuit: true,
      };
    }
    if (url === "virtual:supabase") {
      return {
        format: "module",
        source:
          "export function createServerClient() { return {}; } export function createClient() { return {}; }",
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const {
  encryptCredentialBundle,
  decryptCredentialBundle,
  resolveEncryptionKeyBytes,
  sanitizeIntegrationConnectionSummary,
} = await import("@/lib/integrations/credentials");
const { getWorkspaceIntegrationStates, INTEGRATION_PROVIDER_CATALOG } =
  await import("@/lib/integrations/registry");
const {
  normalizeWaId,
  normalizePhoneE164,
  normalizeEmail,
  resolveOrLinkCustomerProfile,
  TenantIsolationError,
} = await import("@/lib/customer-intelligence/identity");
const { hydrateCustomerIntelligenceFromWhatsApp } = await import(
  "@/lib/customer-intelligence/hydrator"
);
const { DASHBOARD_NAV_ITEMS } = await import("@/components/layout/navigation");
const { assertSameTenant } = await import("@/lib/customer-intelligence/canonical");
const { PROVIDER_EVENT_MAPPINGS, CANONICAL_EVENT_RETENTION_TRIGGERS } =
  await import("@/lib/integrations/provider-mappings");

test("1. Credential encryption fails closed on missing/invalid key and enforces AES-256-GCM + tenant AAD binding", () => {
  assert.throws(() => resolveEncryptionKeyBytes(undefined), /Missing INTEGRATION_ENCRYPTION_KEY/);
  assert.throws(() => resolveEncryptionKeyBytes("too-short"), /Invalid INTEGRATION_ENCRYPTION_KEY/);

  const testHexKey = crypto.randomBytes(32).toString("hex");
  const encrypted = encryptCredentialBundle({
    bundle: {
      accessToken: "shpat_live_secret_token_9876",
      webhookSecret: "whsec_abcdef1234",
    },
    clientId: "tenant_a",
    connectionId: "conn_01",
    rawKey: testHexKey,
  });

  assert.equal(encrypted.algorithm, "aes-256-gcm");
  assert.equal(encrypted.fingerprintLast4, "9876");
  assert.equal(encrypted.ciphertext.includes("shpat_live_secret"), false);

  const decrypted = decryptCredentialBundle({
    payload: encrypted,
    clientId: "tenant_a",
    connectionId: "conn_01",
    rawKey: testHexKey,
  });
  assert.equal(decrypted.accessToken, "shpat_live_secret_token_9876");
  assert.equal(decrypted.webhookSecret, "whsec_abcdef1234");

  // Replaying ciphertext under another tenant or connection must fail AAD auth tag check.
  assert.throws(() =>
    decryptCredentialBundle({
      payload: encrypted,
      clientId: "tenant_b",
      connectionId: "conn_01",
      rawKey: testHexKey,
    }),
  );
});

test("2. Integration registry never reports fake connected states for planned providers", () => {
  const withoutWhatsApp = getWorkspaceIntegrationStates("pilot_a", {
    id: "pilot_a",
    business_name: "Pilot A",
    whatsapp_phone_number_id: null,
    created_at: "2026-12-18T00:00:00.000Z",
    hasAiInstructions: true,
  });

  assert.equal(withoutWhatsApp.length, INTEGRATION_PROVIDER_CATALOG.length);
  for (const item of withoutWhatsApp) {
    assert.equal(item.status, "not_connected");
    assert.equal(item.healthState, "not_configured");
  }

  const withWhatsApp = getWorkspaceIntegrationStates("pilot_a", {
    id: "pilot_a",
    business_name: "Pilot A",
    whatsapp_phone_number_id: "123456789012345",
    created_at: "2026-12-18T00:00:00.000Z",
    hasAiInstructions: true,
  });

  const wa = withWhatsApp.find((i) => i.provider === "whatsapp_cloud_api");
  const shopify = withWhatsApp.find((i) => i.provider === "shopify");
  const klaviyo = withWhatsApp.find((i) => i.provider === "klaviyo");
  const bitespeed = withWhatsApp.find((i) => i.provider === "bitespeed");

  assert.equal(wa?.status, "connected");
  assert.equal(wa?.externalAccountId, "123456789012345");
  assert.equal(shopify?.status, "not_connected");
  assert.equal(klaviyo?.status, "not_connected");
  assert.equal(bitespeed?.status, "not_connected");
  assert.equal(shopify?.capabilities.webhooks, "verified");
  assert.equal(klaviyo?.capabilities.webhooks, "conditional");
  assert.equal(bitespeed?.capabilities.webhooks, "unverified");
  assert.deepEqual(bitespeed?.scopes ?? [], []);
  assert.equal(INTEGRATION_PROVIDER_CATALOG.find((p) => p.provider === "shopify")?.requiredScopes.includes("read_checkouts"), false);

  const sanitized = sanitizeIntegrationConnectionSummary(wa);
  assert.equal(sanitized.provider, "whatsapp_cloud_api");
  assert.equal("ciphertext" in sanitized, false);
  assert.equal("accessToken" in sanitized, false);
});

test("canonical tenant guard rejects cross-tenant links and provider event mappings preserve uncertainty", () => {
  assert.doesNotThrow(() => assertSameTenant(["tenant_a", "tenant_a"]));
  assert.throws(() => assertSameTenant(["tenant_a", "tenant_b"]), /crosses or omits client_id/);
  assert.throws(() => assertSameTenant(["tenant_a", ""]), /crosses or omits client_id/);
  const checkoutCreate = PROVIDER_EVENT_MAPPINGS.find(
    (mapping) => mapping.provider === "shopify" && mapping.sourceEvent === "CHECKOUTS_CREATE",
  );
  assert.equal(checkoutCreate?.canonicalEventType, "checkout.opened");
  assert.notEqual(checkoutCreate?.retentionTrigger, "checkout_abandoned");
  const bitespeed = PROVIDER_EVENT_MAPPINGS.find((mapping) => mapping.provider === "bitespeed");
  assert.equal(bitespeed?.confidence, "unverified");
  assert.equal(bitespeed?.canonicalEventType, null);
  assert.equal(CANONICAL_EVENT_RETENTION_TRIGGERS["message.inbound"], "message_received");
});

test("3. Customer identity resolution deduplicates multi-channel customers and enforces strict tenant isolation", () => {
  assert.equal(normalizeWaId("+91 98765-43210"), "919876543210");
  assert.equal(normalizePhoneE164("919876543210"), "+919876543210");
  assert.equal(normalizeEmail("  Priya@Example.COM "), "priya@example.com");

  const step1 = resolveOrLinkCustomerProfile({
    clientId: "tenant_a",
    existingProfiles: [],
    signal: {
      clientId: "tenant_a",
      provider: "whatsapp",
      waId: "919876543210",
      displayName: "Priya Nair",
      observedAtIso: "2026-12-10T10:00:00.000Z",
    },
  });
  assert.equal(step1.action, "created_new");
  assert.equal(step1.profiles.length, 1);

  // Same customer appears on Shopify using formatted phone + email + Shopify ID -> must NOT duplicate!
  const step2 = resolveOrLinkCustomerProfile({
    clientId: "tenant_a",
    existingProfiles: step1.profiles,
    signal: {
      clientId: "tenant_a",
      provider: "shopify",
      phone: "+91 98765 43210",
      email: "priya@example.com",
      externalCustomerId: "shop_cust_991",
      externalIdentityType: "shopify_customer_id",
      observedAtIso: "2026-12-12T12:00:00.000Z",
    },
  });
  assert.equal(step2.action, "linked_existing");
  assert.equal(step2.profiles.length, 1);
  assert.equal(step2.profile.contact.primaryEmail, "priya@example.com");
  assert.deepEqual(step2.profile.channels, ["whatsapp", "shopify"]);

  // Same customer now appears via Klaviyo using email -> still ONE unified profile!
  const step3 = resolveOrLinkCustomerProfile({
    clientId: "tenant_a",
    existingProfiles: step2.profiles,
    signal: {
      clientId: "tenant_a",
      provider: "klaviyo",
      email: "PRIYA@example.com",
      externalCustomerId: "klav_prof_42",
      externalIdentityType: "klaviyo_profile_id",
      observedAtIso: "2026-12-14T15:00:00.000Z",
    },
  });
  assert.equal(step3.action, "linked_existing");
  assert.equal(step3.profiles.length, 1);
  assert.deepEqual(step3.profile.channels, ["whatsapp", "shopify", "klaviyo"]);

  // Cross-tenant attempt must fail closed.
  assert.throws(
    () =>
      resolveOrLinkCustomerProfile({
        clientId: "tenant_b",
        existingProfiles: step3.profiles,
        signal: {
          clientId: "tenant_b",
          provider: "whatsapp",
          waId: "919876543210",
          observedAtIso: "2026-12-15T10:00:00.000Z",
        },
      }),
    TenantIsolationError,
  );
});

test("4. Customer intelligence hydration computes real segments, timelines, and memory-only contacts", () => {
  const refMs = Date.parse("2026-12-18T00:00:00.000Z");
  const hydrated = hydrateCustomerIntelligenceFromWhatsApp({
    clientId: "tenant_a",
    referenceTimeMs: refMs,
    messages: [
      {
        client_id: "tenant_a",
        wa_id: "919800000001",
        role: "user",
        content: "Hi, keep answers short please.",
        wa_message_id: "wamid.1",
        created_at: "2026-12-17T10:00:00.000Z",
      },
      {
        client_id: "tenant_a",
        wa_id: "919800000001",
        role: "assistant",
        content: "Got it! How can I help?",
        wa_message_id: "wamid.2",
        created_at: "2026-12-17T10:01:00.000Z",
      },
      {
        client_id: "tenant_a",
        wa_id: "919800000002",
        role: "user",
        content: "Checking hours",
        wa_message_id: "wamid.3",
        created_at: "2026-10-01T10:00:00.000Z",
      },
      // Foreign tenant message must be filtered out defensively.
      {
        client_id: "tenant_other",
        wa_id: "919999999999",
        role: "user",
        content: "Should not appear",
        wa_message_id: "wamid.foreign",
        created_at: "2026-12-17T11:00:00.000Z",
      },
    ],
    memoryRecords: [
      {
        id: "mem-1",
        client_id: "tenant_a",
        wa_id: "919800000001",
        memory: "Prefers morning delivery.",
        metadata: {
          name: "Asha Rao",
          communication_preferences: { response_style: "concise" },
        },
        created_at: "2026-12-17T10:00:00.000Z",
        updated_at: "2026-12-17T10:00:30.000Z",
      },
      {
        id: "mem-only",
        client_id: "tenant_a",
        wa_id: "919800000003",
        memory: "VIP referral contact",
        metadata: { name: "Kabir Sen" },
        created_at: "2026-12-15T10:00:00.000Z",
        updated_at: "2026-12-15T10:00:00.000Z",
      },
    ],
  });

  assert.equal(hydrated.profiles.length, 3);
  assert.equal(hydrated.memoryOnlyCount, 1);
  assert.equal(hydrated.active7dCount, 2); // 919800000001 (1d) + mem-only (3d)
  assert.equal(hydrated.inactive30dCount, 1); // 919800000002 (>30d)
  assert.equal(
    hydrated.profiles.some((p) => p.contact.whatsappWaId === "919999999999"),
    false,
  );
  const asha = hydrated.profiles.find(
    (p) => p.contact.whatsappWaId === "919800000001",
  );
  assert.equal(asha?.contact.displayName, "Asha Rao");
  assert.equal(asha?.engagement.responsePreference, "concise");
  assert.equal(asha?.purchaseHistory, null);
});

test("5. Migration 004 defines additive tenant-isolated tables without modifying existing production tables", () => {
  const sql = fs.readFileSync(
    path.join(projectRoot, "docs/migrations/004_retention_platform_foundation.sql"),
    "utf8",
  );

  const expectedTables = [
    "integration_connections",
    "integration_credentials",
    "integration_webhooks",
    "integration_sync_jobs",
    "customer_profiles",
    "customer_identities",
    "customer_events",
    "integration_webhook_deliveries",
    "marketing_campaigns",
    "customer_consent_records",
    "customer_segments",
    "customer_segment_memberships",
    "commerce_orders",
    "commerce_products",
    "commerce_product_variants",
    "commerce_order_items",
    "commerce_refunds",
    "commerce_checkouts",
    "marketing_attributions",
    "automation_workflows",
    "automation_workflow_versions",
    "automation_runs",
    "automation_step_logs",
    "automation_dispatch_ledger",
    "analytics_daily_rollups",
  ];

  assert.equal(expectedTables.length, 25);

  for (const tbl of expectedTables) {
    assert.ok(
      sql.includes(`CREATE TABLE IF NOT EXISTS public.${tbl}`),
      `Missing CREATE TABLE for ${tbl}`,
    );
  }

  assert.match(sql, /UNIQUE NULLS NOT DISTINCT\s*\(client_id, metric_date, channel, dimension_type, dimension_key, currency\)/i);
  assert.match(sql, /GRANT SELECT, INSERT ON TABLE public\.customer_consent_records TO service_role;/i);
  assert.match(sql, /automation_workflow_versions\(workflow_id, client_id, version_number\)/i);
  assert.equal((sql.match(/\bREFERENCES public\./gi) ?? []).length, 63);
  assert.equal((sql.match(/CREATE (?:UNIQUE )?INDEX IF NOT EXISTS/gi) ?? []).length, 42);
  assert.match(sql, /protect_published_automation_workflow_version\(\)/);
  assert.match(sql, /FOREIGN KEY \(consent_record_id, client_id, customer_profile_id, channel, consent_purpose, consent_status\)/);
  assert.match(sql, /UNIQUE \(client_id, connection_id, provider, delivery_key\)/);
  assert.match(sql, /UNIQUE \(run_id, step_index\)/);
  assert.match(sql, /'customer_consent_records'.*?GRANT SELECT, INSERT ON TABLE public\.customer_consent_records TO service_role;/s);
  assert.match(sql, /FOREIGN KEY \(order_id, client_id, provider, currency\)[\s\S]*?REFERENCES public\.commerce_orders\(id, client_id, provider, currency\)/);

  // Credential table must NEVER allow browser/authenticated/anon privileges.
  assert.match(
    sql,
    /REVOKE ALL ON TABLE public\.integration_credentials FROM PUBLIC, anon, authenticated;/i,
  );
  assert.match(
    sql,
    /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.integration_credentials TO service_role;/i,
  );

  // client_id must reference public.clients(id) as text, not uuid.
  assert.match(
    sql,
    /client_id text NOT NULL REFERENCES public\.clients\(id\) ON DELETE CASCADE/,
  );

  // Must never touch existing production tables destructively or via ALTER/DROP.
  for (const protectedTable of [
    "clients",
    "client_settings",
    "business_users",
    "whatsapp_messages",
    "customer_memory",
    "whatsapp_message_jobs",
    "demo_leads",
    "platform_admins",
  ]) {
    assert.equal(
      new RegExp(`(ALTER|DROP|TRUNCATE)\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?public\\.${protectedTable}\\b`, "i").test(sql),
      false,
      `Forbidden DDL against existing table ${protectedTable}`,
    );
  }
});

test("6. Dashboard navigation preserves existing routes and admin isolation invariants", () => {
  const hrefs = new Set(DASHBOARD_NAV_ITEMS.map((item) => item.href));
  for (const requiredRoute of [
    "/overview",
    "/analytics",
    "/customers",
    "/engagement",
    "/conversations",
    "/retention",
    "/integrations",
    "/whatsapp",
    "/knowledge-base",
    "/ai-assistant",
    "/leads",
    "/business-settings",
    "/account-settings",
  ]) {
    assert.equal(hrefs.has(requiredRoute), true, `Missing route ${requiredRoute}`);
  }

  const leadsNav = DASHBOARD_NAV_ITEMS.find((item) => item.href === "/leads");
  assert.equal(leadsNav?.platformAdminOnly, true);
  assert.equal(
    DASHBOARD_NAV_ITEMS.some((item) => item.href.includes("sales-agent")),
    false,
  );
});
