import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

// Resolve Next.js `@/` aliases and lightweight server stubs so tests execute
// the real production TypeScript modules directly in Node.js v25+.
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
    if (specifier === "@supabase/ssr") {
      return { url: "virtual:supabase-ssr", shortCircuit: true };
    }
    if (specifier === "@supabase/supabase-js") {
      return { url: "virtual:supabase-js", shortCircuit: true };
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
        source: "export async function cookies() { return { getAll: () => [], get: () => undefined, set() {} }; }",
        shortCircuit: true,
      };
    }
    if (url === "virtual:next-navigation") {
      return {
        format: "module",
        source: "export function redirect(url) { throw new Error(`REDIRECT:${url}`); }",
        shortCircuit: true,
      };
    }
    if (url === "virtual:supabase-ssr" || url === "virtual:supabase-js") {
      return {
        format: "module",
        source: "export function createServerClient() { return {}; } export function createClient() { return {}; }",
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { parsePlatformLeadAdminIds, isAuthorizedPlatformLeadAdmin } =
  await import("@/lib/server/platform-admin");
const { loadPlatformLeads } = await import("@/lib/data/leads");
const { performUpdateLeadStatus, performRetryLeadNotification } =
  await import("@/app/actions/leads");
const { DASHBOARD_NAV_ITEMS } = await import("@/components/layout/navigation");

const PLATFORM_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const WORKSPACE_OWNER_ID = "22222222-2222-4222-8222-222222222222";
const WORKSPACE_ADMIN_ID = "33333333-3333-4333-8333-333333333333";
const WORKSPACE_STAFF_ID = "44444444-4444-4444-8444-444444444444";
const SAMPLE_LEAD_ID = "55555555-5555-4555-8555-555555555555";

const SAMPLE_LEAD = {
  id: SAMPLE_LEAD_ID,
  reference_id: "CW-DEMO-ABC123",
  name: "Priya Nair",
  business_name: "Malabar Roasters",
  work_email: "priya@malabar.example",
  whatsapp_number: "+91 9811122233",
  business_type: "Restaurant / Cafe",
  automation_goal: "Automate cafe hours and menu FAQs on WhatsApp.",
  notification_status: "failed",
  notification_attempts: 1,
  notification_error: "Simulated transient timeout",
  notification_sent_at: null,
  email_provider_id: null,
  lead_status: "new",
  created_at: "2026-12-16T18:00:00.000Z",
  updated_at: "2026-12-16T18:00:00.000Z",
};

/**
 * Simulates Supabase SSR + RLS checks alongside workspace membership records
 * so every test verifies BOTH server allowlist checks and database RLS behavior.
 */
function createMockLeadDeps(actor, { platformAdminDbSet = new Set([PLATFORM_ADMIN_ID]) } = {}) {
  let dbLead = { ...SAMPLE_LEAD };
  let rlsQueriesAttempted = 0;
  let adminMutationsAttempted = 0;
  let emailsAttempted = 0;

  // Notice: ordinary business_users roles ('owner', 'admin', 'staff') NEVER grant RLS access.
  const isDbRlsAllowed = () =>
    Boolean(actor.userId && platformAdminDbSet.has(actor.userId));

  return {
    counters: () => ({
      rlsQueriesAttempted,
      adminMutationsAttempted,
      emailsAttempted,
    }),
    queryLeadsRls: async () => {
      rlsQueriesAttempted += 1;
      if (!isDbRlsAllowed()) {
        return { data: [], error: null };
      }
      return { data: [dbLead], error: null };
    },
    actionDeps: {
      async getAuthenticatedUserId() {
        return actor.userId;
      },
      async updateLeadStatusRls(leadId, leadStatus) {
        rlsQueriesAttempted += 1;
        if (!isDbRlsAllowed() || leadId !== dbLead.id) {
          return { data: null, error: "Row-level security rejected update" };
        }
        dbLead = { ...dbLead, lead_status: leadStatus };
        return { data: dbLead, error: null };
      },
      async getLeadRls(leadId) {
        rlsQueriesAttempted += 1;
        if (!isDbRlsAllowed() || leadId !== dbLead.id) {
          return { data: null, error: "Not accessible" };
        }
        return { data: dbLead, error: null };
      },
      async updateLeadNotificationAdmin(leadId, patch) {
        adminMutationsAttempted += 1;
        if (leadId !== dbLead.id) {
          return { data: null, error: "Not found" };
        }
        dbLead = { ...dbLead, ...patch };
        return { data: dbLead, error: null };
      },
      async sendEmail() {
        emailsAttempted += 1;
        return {
          status: "sent",
          providerId: "resend_msg_01",
          errorMessage: null,
        };
      },
    },
  };
}

test("1. Fail-closed PLATFORM_LEAD_ADMIN_USER_IDS parsing rejects missing or malformed values", () => {
  assert.equal(parsePlatformLeadAdminIds(undefined).configured, false);
  assert.equal(parsePlatformLeadAdminIds("").configured, false);
  assert.equal(parsePlatformLeadAdminIds("   ").configured, false);
  assert.equal(parsePlatformLeadAdminIds("not-a-uuid").configured, false);
  assert.equal(
    parsePlatformLeadAdminIds(`${PLATFORM_ADMIN_ID},invalid-entry`).configured,
    false,
  );
  assert.equal(
    isAuthorizedPlatformLeadAdmin(PLATFORM_ADMIN_ID, undefined),
    false,
  );
  assert.equal(
    isAuthorizedPlatformLeadAdmin(PLATFORM_ADMIN_ID, `${PLATFORM_ADMIN_ID},bad`),
    false,
  );

  const valid = parsePlatformLeadAdminIds(
    ` ${PLATFORM_ADMIN_ID.toUpperCase()} `,
  );
  assert.equal(valid.configured, true);
  assert.equal(
    isAuthorizedPlatformLeadAdmin(PLATFORM_ADMIN_ID, PLATFORM_ADMIN_ID),
    true,
  );
});

test("2. Authorized platform admin can read leads, update status, and retry email notifications", async () => {
  const allowlist = PLATFORM_ADMIN_ID;
  const mock = createMockLeadDeps({
    userId: PLATFORM_ADMIN_ID,
    workspaceRole: "owner",
  });

  const readRes = await loadPlatformLeads({
    userId: PLATFORM_ADMIN_ID,
    rawAllowlist: allowlist,
    queryLeads: mock.queryLeadsRls,
  });
  assert.equal(readRes.authorized, true);
  assert.equal(readRes.leads.length, 1);

  const statusRes = await performUpdateLeadStatus(
    { leadId: SAMPLE_LEAD_ID, leadStatus: "contacted" },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(statusRes.ok, true);
  assert.equal(statusRes.lead?.lead_status, "contacted");

  const retryRes = await performRetryLeadNotification(
    { leadId: SAMPLE_LEAD_ID },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(retryRes.ok, true);
  assert.equal(retryRes.lead?.notification_status, "sent");
  assert.equal(retryRes.lead?.notification_attempts, 2);
  assert.equal(mock.counters().emailsAttempted, 1);
  assert.equal(mock.counters().adminMutationsAttempted, 1);
});

test("3. Workspace owner (not a platform admin) is denied lead reads and all lead mutations", async () => {
  const allowlist = PLATFORM_ADMIN_ID;
  const mock = createMockLeadDeps({
    userId: WORKSPACE_OWNER_ID,
    workspaceRole: "owner",
  });

  const readRes = await loadPlatformLeads({
    userId: WORKSPACE_OWNER_ID,
    rawAllowlist: allowlist,
    queryLeads: mock.queryLeadsRls,
  });
  assert.equal(readRes.authorized, false);
  assert.equal(readRes.leads.length, 0);

  const statusRes = await performUpdateLeadStatus(
    { leadId: SAMPLE_LEAD_ID, leadStatus: "archived" },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(statusRes.ok, false);

  const retryRes = await performRetryLeadNotification(
    { leadId: SAMPLE_LEAD_ID },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(retryRes.ok, false);
  assert.deepEqual(mock.counters(), {
    rlsQueriesAttempted: 0,
    adminMutationsAttempted: 0,
    emailsAttempted: 0,
  });
});

test("4. Workspace admin (not a platform admin) is denied lead reads and all lead mutations", async () => {
  const allowlist = PLATFORM_ADMIN_ID;
  const mock = createMockLeadDeps({
    userId: WORKSPACE_ADMIN_ID,
    workspaceRole: "admin",
  });

  const readRes = await loadPlatformLeads({
    userId: WORKSPACE_ADMIN_ID,
    rawAllowlist: allowlist,
    queryLeads: mock.queryLeadsRls,
  });
  assert.equal(readRes.authorized, false);
  assert.equal(readRes.leads.length, 0);

  const statusRes = await performUpdateLeadStatus(
    { leadId: SAMPLE_LEAD_ID, leadStatus: "contacted" },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(statusRes.ok, false);

  const retryRes = await performRetryLeadNotification(
    { leadId: SAMPLE_LEAD_ID },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(retryRes.ok, false);
  assert.equal(mock.counters().rlsQueriesAttempted, 0);
  assert.equal(mock.counters().emailsAttempted, 0);
});

test("5. Staff user is denied lead reads and all lead mutations", async () => {
  const allowlist = PLATFORM_ADMIN_ID;
  const mock = createMockLeadDeps({
    userId: WORKSPACE_STAFF_ID,
    workspaceRole: "staff",
  });

  const readRes = await loadPlatformLeads({
    userId: WORKSPACE_STAFF_ID,
    rawAllowlist: allowlist,
    queryLeads: mock.queryLeadsRls,
  });
  assert.equal(readRes.authorized, false);
  assert.equal(readRes.leads.length, 0);

  const statusRes = await performUpdateLeadStatus(
    { leadId: SAMPLE_LEAD_ID, leadStatus: "archived" },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(statusRes.ok, false);

  const retryRes = await performRetryLeadNotification(
    { leadId: SAMPLE_LEAD_ID },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(retryRes.ok, false);
  assert.equal(mock.counters().emailsAttempted, 0);
});

test("6. Unauthenticated visitor is denied lead reads and all lead mutations", async () => {
  const allowlist = PLATFORM_ADMIN_ID;
  const mock = createMockLeadDeps({ userId: null, workspaceRole: null });

  const readRes = await loadPlatformLeads({
    userId: null,
    rawAllowlist: allowlist,
    queryLeads: mock.queryLeadsRls,
  });
  assert.equal(readRes.authorized, false);
  assert.equal(readRes.leads.length, 0);

  const statusRes = await performUpdateLeadStatus(
    { leadId: SAMPLE_LEAD_ID, leadStatus: "contacted" },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(statusRes.ok, false);
  assert.equal(statusRes.message, "Authentication required.");

  const retryRes = await performRetryLeadNotification(
    { leadId: SAMPLE_LEAD_ID },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(retryRes.ok, false);
  assert.equal(retryRes.message, "Authentication required.");
  assert.equal(mock.counters().rlsQueriesAttempted, 0);
});

test("7. Database RLS rejection still blocks retry even if server allowlist matches", async () => {
  const allowlist = PLATFORM_ADMIN_ID;
  const mock = createMockLeadDeps(
    { userId: PLATFORM_ADMIN_ID, workspaceRole: "owner" },
    { platformAdminDbSet: new Set() },
  );

  const statusRes = await performUpdateLeadStatus(
    { leadId: SAMPLE_LEAD_ID, leadStatus: "contacted" },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(statusRes.ok, false);

  const retryRes = await performRetryLeadNotification(
    { leadId: SAMPLE_LEAD_ID },
    mock.actionDeps,
    allowlist,
  );
  assert.equal(retryRes.ok, false);
  assert.equal(mock.counters().emailsAttempted, 0);
  assert.equal(mock.counters().adminMutationsAttempted, 0);
});

test("8. SQL migration, navigation gating, and client bundle non-exposure invariants hold", () => {
  const sql = fs.readFileSync(
    path.join(projectRoot, "docs/migrations/002_demo_leads.sql"),
    "utf8",
  );
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.platform_admins/i);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.is_platform_lead_admin\(\)/i);
  assert.match(sql, /REVOKE ALL ON TABLE public\.platform_admins FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /USING \(public\.is_platform_lead_admin\(\)\)/i);
  assert.doesNotMatch(
    sql,
    /CREATE POLICY[^\n]*\n[^\n]*business_users/i,
  );

  const leadsNav = DASHBOARD_NAV_ITEMS.find((item) => item.href === "/leads");
  assert.equal(leadsNav?.platformAdminOnly, true);

  // Confirm no client component references server allowlists or notification secrets/email
  const componentsDir = path.join(projectRoot, "src/components");
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : [full];
    });

  for (const file of walk(componentsDir)) {
    const content = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(content, /PLATFORM_LEAD_ADMIN_USER_IDS/);
    assert.doesNotMatch(content, /DEMO_NOTIFICATION_EMAIL/);
    assert.doesNotMatch(content, /RESEND_API_KEY/);
    assert.doesNotMatch(content, /SUPABASE_SERVICE_ROLE_KEY/);
    assert.doesNotMatch(content, /shubham4yas@gmail\.com/i);
  }
});
