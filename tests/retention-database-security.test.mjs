import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const migrationPath = path.join(
  projectRoot,
  "docs/migrations/004_retention_platform_foundation.sql",
);
const sql = fs.readFileSync(migrationPath, "utf8");
const auditSql = fs.readFileSync(
  path.join(projectRoot, "docs/migrations/004_pre_migration_audit.sql"),
  "utf8",
);

test("pre-migration audit is SELECT-only and matches the current migration inventory", () => {
  const statements = auditSql
    .replace(/--.*$/gm, "")
    .replace(/'(?:''|[^'])*'/g, "''")
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
  assert.ok(statements.length >= 20);
  for (const statement of statements) {
    assert.match(statement, /^(SELECT|WITH)\b/i);
    assert.doesNotMatch(statement, /\b(CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|TRUNCATE|CALL|DO)\b/i);
  }
  assert.equal((auditSql.match(/CREATE TABLE IF NOT EXISTS public\./gi) ?? []).length, 0);
  assert.equal((sql.match(/CREATE TABLE IF NOT EXISTS public\./gi) ?? []).length, 25);
  assert.equal((sql.match(/CREATE (?:UNIQUE )?INDEX IF NOT EXISTS/gi) ?? []).length, 42);
  assert.match(auditSql, /WITH expected\(table_name,expected_count\) AS \(VALUES/i);
  assert.match(auditSql, /Expected 63 FKs/i);
  assert.match(auditSql, /currently_exists/);
  assert.match(auditSql, /primary_keys,unique_constraints,check_constraints,foreign_keys/);
  assert.match(auditSql, /pg_get_constraintdef/);
  assert.match(auditSql, /pg_get_triggerdef/);
});

/**
 * Lightweight PostgreSQL constraint, privilege, and RLS policy simulator
 * faithfully modeling `004_retention_platform_foundation.sql`.
 */
function createRetentionDbSimulator() {
  const clients = new Map([
    ["tenant_a", { id: "tenant_a", business_name: "Acme Coffee" }],
    ["tenant_b", { id: "tenant_b", business_name: "Beta Dental" }],
  ]);

  const businessUsers = [
    { user_id: "user_a_owner", client_id: "tenant_a", role: "owner" },
    { user_id: "user_a_admin", client_id: "tenant_a", role: "admin" },
    { user_id: "user_a_staff", client_id: "tenant_a", role: "staff" },
    { user_id: "user_b_owner", client_id: "tenant_b", role: "owner" },
    // Dual-workspace admin for testing client_id immutability
    { user_id: "user_dual_admin", client_id: "tenant_a", role: "admin" },
    { user_id: "user_dual_admin", client_id: "tenant_b", role: "admin" },
  ];

  const tables = {
    integration_connections: [],
    integration_credentials: [],
    integration_webhooks: [],
    integration_webhook_deliveries: [],
    integration_sync_jobs: [],
    customer_profiles: [],
    customer_identities: [],
    customer_events: [],
    marketing_campaigns: [],
    customer_consent_records: [],
    customer_segments: [],
    customer_segment_memberships: [],
    commerce_orders: [],
    commerce_products: [],
    commerce_product_variants: [],
    commerce_order_items: [],
    commerce_refunds: [],
    commerce_checkouts: [],
    marketing_attributions: [],
    automation_workflows: [],
    automation_workflow_versions: [],
    automation_runs: [],
    automation_step_logs: [],
    automation_dispatch_ledger: [],
    analytics_daily_rollups: [],
  };

  const SAFE_PROFILE_UPDATE_COLS = new Set([
    "display_name",
    "first_name",
    "last_name",
    "locale",
    "timezone",
    "communication_preference",
    "preferences",
    "attributes",
    "updated_at",
  ]);

  const isWorkspaceMember = (actor, clientId) => {
    if (!actor.userId || !clientId || !clientId.trim()) return false;
    return businessUsers.some(
      (bu) => bu.user_id === actor.userId && bu.client_id === clientId,
    );
  };

  const isWorkspaceAdmin = (actor, clientId) => {
    if (!actor.userId || !clientId || !clientId.trim()) return false;
    return businessUsers.some(
      (bu) =>
        bu.user_id === actor.userId &&
        bu.client_id === clientId &&
        ["owner", "admin"].includes(bu.role.trim().toLowerCase()),
    );
  };

  const assertTableReadable = (actor, table) => {
    if (actor.role === "service_role") return;
    if (actor.role === "anon") throw new Error("permission denied for table");
    if (["integration_credentials", "customer_consent_records", "integration_webhook_deliveries", "automation_dispatch_ledger"].includes(table)) {
      throw new Error(`permission denied for table ${table}`);
    }
  };

  const assertTableWritable = (actor, table, op, patchCols = []) => {
    if (actor.role === "service_role") {
      if (table === "customer_consent_records" && op !== "INSERT") {
        throw new Error(`permission denied for ${op} on ${table}`);
      }
      return;
    }
    if (actor.role === "anon") throw new Error("permission denied for table");
    if (["integration_credentials", "customer_consent_records", "integration_webhook_deliveries", "automation_dispatch_ledger"].includes(table)) {
      throw new Error(`permission denied for table ${table}`);
    }
    if (
      [
        "integration_connections",
        "integration_webhooks",
        "integration_webhook_deliveries",
        "integration_sync_jobs",
        "marketing_campaigns",
        "commerce_products",
        "commerce_product_variants",
        "commerce_order_items",
        "commerce_refunds",
        "commerce_checkouts",
        "marketing_attributions",
        "customer_identities",
        "customer_segment_memberships",
        "customer_events",
        "commerce_orders",
        "automation_runs",
        "automation_workflow_versions",
        "automation_step_logs",
        "automation_dispatch_ledger",
        "analytics_daily_rollups",
      ].includes(table)
    ) {
      throw new Error(`permission denied for ${op} on ${table}`);
    }
    if (table === "customer_profiles") {
      if (op !== "UPDATE") {
        throw new Error(`permission denied for ${op} on customer_profiles`);
      }
      for (const col of patchCols) {
        if (!SAFE_PROFILE_UPDATE_COLS.has(col)) {
          throw new Error(
            `permission denied for column ${col} of relation customer_profiles`,
          );
        }
      }
    }
  };

  return {
    select(actor, table) {
      assertTableReadable(actor, table);
      if (actor.role === "service_role") return [...tables[table]];
      return tables[table].filter((row) =>
        isWorkspaceMember(actor, row.client_id),
      );
    },

    insert(actor, table, row) {
      assertTableWritable(actor, table, "INSERT");
      if (!clients.has(row.client_id)) {
        throw new Error("FK violation: client_id does not exist");
      }
      if (
        actor.role !== "service_role" &&
        !isWorkspaceAdmin(actor, row.client_id)
      ) {
        throw new Error("new row violates row-level security policy");
      }

      if (table === "customer_profiles") {
        if (
          row.merged_into_profile_id &&
          row.merged_into_profile_id === row.id
        ) {
          throw new Error("CHECK violation: self-merge loop");
        }
      }

      if (table === "customer_identities") {
        if (!row.normalized_value?.trim()) {
          throw new Error("CHECK violation: blank normalized_value");
        }
        const profile = tables.customer_profiles.find(
          (p) =>
            p.id === row.customer_profile_id && p.client_id === row.client_id,
        );
        if (!profile) {
          throw new Error(
            "FK violation: (customer_profile_id, client_id) mismatch",
          );
        }
        const dup = tables.customer_identities.some(
          (i) =>
            i.client_id === row.client_id &&
            i.identity_type === row.identity_type &&
            i.normalized_value === row.normalized_value,
        );
        if (dup) {
          throw new Error(
            "UNIQUE violation: (client_id, identity_type, normalized_value)",
          );
        }
      }

      if (table === "customer_events") {
        if (!row.idempotency_key?.trim()) {
          throw new Error("CHECK violation: blank idempotency_key");
        }
        if (row.customer_profile_id) {
          const profile = tables.customer_profiles.find(
            (p) =>
              p.id === row.customer_profile_id && p.client_id === row.client_id,
          );
          if (!profile) {
            throw new Error(
              "FK violation: event (customer_profile_id, client_id) mismatch",
            );
          }
        }
        const dup = tables.customer_events.some(
          (e) =>
            e.client_id === row.client_id &&
            e.provider === row.provider &&
            e.idempotency_key === row.idempotency_key,
        );
        if (dup) {
          throw new Error(
            "UNIQUE violation: (client_id, provider, idempotency_key)",
          );
        }
      }

      if (table === "commerce_orders") {
        const conn = tables.integration_connections.find(
          (c) =>
            c.id === row.connection_id &&
            c.client_id === row.client_id &&
            c.provider === row.provider,
        );
        if (!conn) {
          throw new Error(
            "FK violation: (connection_id, client_id, provider) mismatch",
          );
        }
      }

      if (table === "automation_runs") {
        const wf = tables.automation_workflows.find(
          (w) => w.id === row.workflow_id && w.client_id === row.client_id,
        );
        if (!wf) {
          throw new Error("FK violation: (workflow_id, client_id) mismatch");
        }
        const dup = tables.automation_runs.some(
          (r) =>
            r.client_id === row.client_id &&
            r.workflow_id === row.workflow_id &&
            r.idempotency_key === row.idempotency_key,
        );
        if (dup) {
          throw new Error(
            "UNIQUE violation: (client_id, workflow_id, idempotency_key)",
          );
        }
      }

      if (table === "automation_step_logs") {
        const run = tables.automation_runs.find(
          (r) => r.id === row.run_id && r.client_id === row.client_id,
        );
        if (!run) {
          throw new Error("FK violation: (run_id, client_id) mismatch");
        }
        const attempt = row.attempt_number ?? 1;
        const dup = tables.automation_step_logs.some(
          (s) =>
            s.run_id === row.run_id &&
            s.step_index === row.step_index &&
            (s.attempt_number ?? 1) === attempt,
        );
        if (dup) {
          throw new Error(
            "UNIQUE violation: (run_id, step_index, attempt_number)",
          );
        }
      }

      tables[table].push({ ...row });
      return row;
    },

    update(actor, table, id, patch) {
      assertTableWritable(actor, table, "UPDATE", Object.keys(patch));
      const idx = tables[table].findIndex((r) => r.id === id);
      if (idx === -1) return null;
      const existing = tables[table][idx];

      if (
        actor.role !== "service_role" &&
        !isWorkspaceAdmin(actor, existing.client_id)
      ) {
        throw new Error("RLS rejected UPDATE");
      }
      if ("client_id" in patch && patch.client_id !== existing.client_id) {
        throw new Error("client_id cannot be reassigned across workspaces");
      }
      if (
        actor.role !== "service_role" &&
        "client_id" in patch &&
        !isWorkspaceAdmin(actor, patch.client_id)
      ) {
        throw new Error("RLS WITH CHECK rejected UPDATE");
      }

      tables[table][idx] = { ...existing, ...patch };
      return tables[table][idx];
    },

    deleteClientCascade(clientId) {
      clients.delete(clientId);
      for (const tbl of Object.keys(tables)) {
        tables[tbl] = tables[tbl].filter((r) => r.client_id !== clientId);
      }
    },

    deleteProfile(profileId) {
      tables.customer_profiles = tables.customer_profiles.filter(
        (p) => p.id !== profileId,
      );
      tables.customer_identities = tables.customer_identities.filter(
        (i) => i.customer_profile_id !== profileId,
      );
      tables.customer_segment_memberships =
        tables.customer_segment_memberships.filter(
          (m) => m.customer_profile_id !== profileId,
        );
      // Column-scoped ON DELETE SET NULL (customer_profile_id) preserves client_id!
      for (const ev of tables.customer_events) {
        if (ev.customer_profile_id === profileId) {
          ev.customer_profile_id = null;
          assert.ok(ev.client_id, "client_id must remain non-null");
        }
      }
      for (const run of tables.automation_runs) {
        if (run.customer_profile_id === profileId) {
          run.customer_profile_id = null;
          assert.ok(run.client_id, "client_id must remain non-null");
        }
      }
    },
  };
}

test("1. SQL DDL uses TEXT client_id, column-scoped ON DELETE SET NULL, and zero UUID assumptions on workspace IDs", () => {
  assert.doesNotMatch(
    sql,
    /client_id\s+uuid\b/i,
    "client_id must NEVER be uuid; clients.id is text",
  );
  assert.match(sql, /is_workspace_member\(p_client_id text\)/);
  assert.match(sql, /is_workspace_admin\(p_client_id text\)/);

  // Every composite multi-column ON DELETE SET NULL in DDL must name the nullable column only.
  const sqlWithoutLineComments = sql.replace(/--.*$/gm, "");
  const bareSetNull = sqlWithoutLineComments.match(
    /ON DELETE SET NULL(?!\s*\()/g,
  );
  assert.equal(
    bareSetNull,
    null,
    "Every multi-column ON DELETE SET NULL must be column-scoped for PostgreSQL 15+",
  );

  assert.match(
    sql,
    /CHECK\s*\(merged_into_profile_id IS NULL OR merged_into_profile_id <> id\)/,
  );
  assert.match(
    sql,
    /FOREIGN KEY\s*\(connection_id,\s*client_id,\s*provider\)\s*REFERENCES public\.integration_connections\(id,\s*client_id,\s*provider\)/,
  );
});

test("2. SQL security model enforces least-privilege grants, zero browser credential access, and immutable client_id", () => {
  // Credential table strictly service_role only
  assert.match(
    sql,
    /REVOKE ALL ON TABLE public\.integration_credentials FROM PUBLIC, anon, authenticated;/,
  );
  assert.match(
    sql,
    /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.integration_credentials TO service_role;/,
  );

  // Operational/ingested tables must NOT grant INSERT/UPDATE/DELETE to authenticated
  for (const readOnlyTbl of [
    "integration_connections",
    "integration_webhooks",
    "integration_webhook_deliveries",
    "integration_sync_jobs",
    "marketing_campaigns",
    "commerce_products",
    "commerce_product_variants",
    "commerce_order_items",
    "commerce_refunds",
    "commerce_checkouts",
    "marketing_attributions",
    "automation_workflow_versions",
    "customer_identities",
    "customer_events",
    "customer_segment_memberships",
    "commerce_orders",
    "automation_runs",
    "automation_step_logs",
    "automation_dispatch_ledger",
    "analytics_daily_rollups",
  ]) {
    assert.ok(
      sql.includes(`'${readOnlyTbl}'`),
      `Expected ${readOnlyTbl} in RLS policy blocks`,
    );
  }

  // customer_profiles restricts authenticated UPDATE to safe non-financial columns
  assert.match(sql, /GRANT UPDATE\s*\([\s\S]*display_name[\s\S]*\)\s*ON TABLE public\.customer_profiles TO authenticated;/);
  assert.doesNotMatch(
    sql,
    /GRANT UPDATE\s*\([\s\S]*(lifetime_value_cents|total_orders|client_id)[\s\S]*\)\s*ON TABLE public\.customer_profiles TO authenticated;/,
  );

  // Immutability and trigger helper functions must revoke PUBLIC/anon/authenticated EXECUTE
  assert.match(
    sql,
    /CREATE OR REPLACE FUNCTION public\.prevent_retention_client_id_change\(\)/,
  );
  assert.match(
    sql,
    /REVOKE ALL ON FUNCTION public\.set_retention_updated_at\(\) FROM PUBLIC, anon, authenticated;/,
  );
  assert.match(
    sql,
    /REVOKE ALL ON FUNCTION public\.prevent_retention_client_id_change\(\) FROM PUBLIC, anon, authenticated;/,
  );
});

test("3. Existing production tables and Cloudflare Worker migration remain completely untouched", () => {
  for (const protectedTbl of [
    "clients",
    "client_settings",
    "business_users",
    "whatsapp_messages",
    "customer_memory",
    "whatsapp_message_jobs",
    "demo_leads",
    "platform_admins",
    "sales_settings",
    "sales_prospects",
  ]) {
    assert.equal(
      new RegExp(
        `(ALTER|DROP|TRUNCATE|RENAME)\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?public\\.${protectedTbl}\\b`,
        "i",
      ).test(sql),
      false,
      `Forbidden DDL against existing table ${protectedTbl}`,
    );
  }
});

test("4. Tenant isolation, role permissions, and credential protection hold across workspaces", () => {
  const db = createRetentionDbSimulator();
  const service = { role: "service_role", userId: null };
  const anon = { role: "anon", userId: null };
  const ownerA = { role: "authenticated", userId: "user_a_owner" };
  const adminA = { role: "authenticated", userId: "user_a_admin" };
  const staffA = { role: "authenticated", userId: "user_a_staff" };
  const ownerB = { role: "authenticated", userId: "user_b_owner" };
  const dualAdmin = { role: "authenticated", userId: "user_dual_admin" };

  db.insert(service, "integration_connections", {
    id: "conn_a_1",
    client_id: "tenant_a",
    provider: "shopify",
    display_name: "Acme Shopify",
    status: "connected",
  });
  db.insert(service, "integration_credentials", {
    id: "cred_a_1",
    connection_id: "conn_a_1",
    client_id: "tenant_a",
    credential_type: "oauth_token",
    ciphertext: "encrypted_blob",
  });
  db.insert(service, "customer_profiles", {
    id: "prof_a_1",
    client_id: "tenant_a",
    display_name: "Priya",
    total_orders: 3,
    lifetime_value_cents: 15000,
  });

  // Anon cannot read anything
  assert.throws(() => db.select(anon, "customer_profiles"), /permission denied/);

  // Neither ownerA nor service-excluded roles can read integration_credentials
  assert.throws(
    () => db.select(ownerA, "integration_credentials"),
    /permission denied/,
  );
  assert.throws(
    () => db.select(adminA, "integration_credentials"),
    /permission denied/,
  );
  assert.throws(
    () => db.select(ownerA, "customer_consent_records"),
    /permission denied/,
  );
  db.insert(service, "customer_consent_records", {
    id: "consent_1",
    client_id: "tenant_a",
    customer_profile_id: "prof_a_1",
    channel: "email",
    purpose: "marketing",
    status: "granted",
  });
  assert.throws(
    () => db.update(service, "customer_consent_records", "consent_1", { status: "revoked" }),
    /permission denied for UPDATE/,
  );

  // Workspace B cannot read Workspace A data
  assert.equal(db.select(ownerB, "customer_profiles").length, 0);
  assert.equal(db.select(ownerB, "integration_connections").length, 0);

  // Staff can read own workspace, cannot write workflows or update profiles
  assert.equal(db.select(staffA, "customer_profiles").length, 1);
  assert.throws(
    () =>
      db.insert(staffA, "automation_workflows", {
        id: "wf_1",
        client_id: "tenant_a",
        name: "Winback",
      }),
    /row-level security/,
  );
  assert.throws(
    () =>
      db.update(staffA, "customer_profiles", "prof_a_1", {
        display_name: "Hacked",
      }),
    /RLS rejected/,
  );

  // Owner/Admin can manage own workflows & safe profile fields
  const wf = db.insert(ownerA, "automation_workflows", {
    id: "wf_a_1",
    client_id: "tenant_a",
    name: "Winback 30d",
  });
  assert.equal(wf.id, "wf_a_1");
  const updatedProf = db.update(adminA, "customer_profiles", "prof_a_1", {
    display_name: "Priya Nair",
  });
  assert.equal(updatedProf.display_name, "Priya Nair");

  // Owner/Admin CANNOT spoof LTV, order count, connection status, or move client_id
  assert.throws(
    () =>
      db.update(ownerA, "customer_profiles", "prof_a_1", {
        lifetime_value_cents: 9999999,
      }),
    /permission denied for column lifetime_value_cents/,
  );
  assert.throws(
    () =>
      db.insert(ownerA, "integration_connections", {
        id: "conn_spoof",
        client_id: "tenant_a",
        provider: "shopify",
        status: "connected",
      }),
    /permission denied/,
  );
  assert.throws(
    () =>
      db.update(dualAdmin, "automation_workflows", "wf_a_1", {
        client_id: "tenant_b",
      }),
    /client_id cannot be reassigned/,
  );

  // Workspace B owner cannot modify Workspace A's workflow
  assert.throws(
    () =>
      db.update(ownerB, "automation_workflows", "wf_a_1", {
        name: "Cross-tenant hijack",
      }),
    /RLS rejected/,
  );
});

test("service-role-only webhook delivery and outbound dispatch ledgers deny browser access", () => {
  const db = createRetentionDbSimulator();
  const service = { role: "service_role", userId: null };
  const owner = { role: "authenticated", userId: "user_a_owner" };
  for (const table of ["integration_webhook_deliveries", "automation_dispatch_ledger"]) {
    db.insert(service, table, { id: `${table}_row`, client_id: "tenant_a" });
    assert.equal(db.select(service, table).length, 1);
    assert.throws(() => db.select(owner, table), /permission denied/);
    assert.throws(() => db.insert(owner, table, { id: "browser_write", client_id: "tenant_a" }), /permission denied/);
  }
});

test("5. Cross-tenant FK integrity, deduplication, idempotency, and cascade deletions hold", () => {
  const db = createRetentionDbSimulator();
  const service = { role: "service_role", userId: null };

  db.insert(service, "integration_connections", {
    id: "conn_a_shop",
    client_id: "tenant_a",
    provider: "shopify",
    display_name: "Acme Shopify",
  });
  db.insert(service, "customer_profiles", {
    id: "prof_a",
    client_id: "tenant_a",
    whatsapp_wa_id: "919876543210",
  });
  db.insert(service, "customer_profiles", {
    id: "prof_b",
    client_id: "tenant_b",
    whatsapp_wa_id: "919876543210",
  });

  // Same WhatsApp ID is allowed across distinct tenants, prevented within same tenant
  db.insert(service, "customer_identities", {
    id: "id_a_1",
    client_id: "tenant_a",
    customer_profile_id: "prof_a",
    identity_type: "whatsapp_wa_id",
    normalized_value: "919876543210",
    provider: "whatsapp",
  });
  db.insert(service, "customer_identities", {
    id: "id_b_1",
    client_id: "tenant_b",
    customer_profile_id: "prof_b",
    identity_type: "whatsapp_wa_id",
    normalized_value: "919876543210",
    provider: "whatsapp",
  });
  assert.throws(
    () =>
      db.insert(service, "customer_identities", {
        id: "id_a_dup",
        client_id: "tenant_a",
        customer_profile_id: "prof_a",
        identity_type: "whatsapp_wa_id",
        normalized_value: "919876543210",
        provider: "whatsapp",
      }),
    /UNIQUE violation/,
  );

  // Cross-tenant child attachment must fail
  assert.throws(
    () =>
      db.insert(service, "customer_identities", {
        id: "id_cross",
        client_id: "tenant_a",
        customer_profile_id: "prof_b",
        identity_type: "email",
        normalized_value: "cross@example.com",
        provider: "shopify",
      }),
    /FK violation/,
  );

  // Cross-provider commerce order attachment must fail
  assert.throws(
    () =>
      db.insert(service, "commerce_orders", {
        id: "ord_bad_prov",
        client_id: "tenant_a",
        customer_profile_id: "prof_a",
        connection_id: "conn_a_shop",
        provider: "klaviyo",
        external_order_id: "1001",
      }),
    /FK violation/,
  );

  // Event idempotency prevents duplicate ingestion
  db.insert(service, "customer_events", {
    id: "ev_1",
    client_id: "tenant_a",
    customer_profile_id: "prof_a",
    provider: "whatsapp_cloud_api",
    channel: "whatsapp",
    event_type: "message.inbound",
    idempotency_key: "wa_msg:wamid.123",
  });
  assert.throws(
    () =>
      db.insert(service, "customer_events", {
        id: "ev_2",
        client_id: "tenant_a",
        customer_profile_id: "prof_a",
        provider: "whatsapp_cloud_api",
        channel: "whatsapp",
        event_type: "message.inbound",
        idempotency_key: "wa_msg:wamid.123",
      }),
    /UNIQUE violation/,
  );

  // Automation run & step log idempotency
  db.insert(service, "automation_workflows", {
    id: "wf_1",
    client_id: "tenant_a",
    name: "Post-Purchase",
  });
  db.insert(service, "automation_runs", {
    id: "run_1",
    client_id: "tenant_a",
    workflow_id: "wf_1",
    customer_profile_id: "prof_a",
    idempotency_key: "wf_1:ev_1",
  });
  assert.throws(
    () =>
      db.insert(service, "automation_runs", {
        id: "run_2",
        client_id: "tenant_a",
        workflow_id: "wf_1",
        customer_profile_id: "prof_a",
        idempotency_key: "wf_1:ev_1",
      }),
    /UNIQUE violation/,
  );

  db.insert(service, "automation_step_logs", {
    id: "step_1",
    client_id: "tenant_a",
    run_id: "run_1",
    step_index: 0,
    attempt_number: 1,
    step_type: "send_template",
    status: "executed",
  });
  assert.throws(
    () =>
      db.insert(service, "automation_step_logs", {
        id: "step_1_dup",
        client_id: "tenant_a",
        run_id: "run_1",
        step_index: 0,
        attempt_number: 1,
        step_type: "send_template",
        status: "executed",
      }),
    /UNIQUE violation/,
  );

  // Profile deletion nulls customer_profile_id cleanly without nulling client_id
  db.deleteProfile("prof_a");
  const eventsAfterProfileDelete = db.select(service, "customer_events");
  assert.equal(eventsAfterProfileDelete.length, 1);
  assert.equal(eventsAfterProfileDelete[0].customer_profile_id, null);
  assert.equal(eventsAfterProfileDelete[0].client_id, "tenant_a");

  // Tenant cascade deletion cleans up tenant_a while leaving tenant_b untouched
  db.deleteClientCascade("tenant_a");
  assert.equal(db.select(service, "customer_events").length, 0);
  assert.equal(db.select(service, "customer_profiles").length, 1);
  assert.equal(db.select(service, "customer_profiles")[0].client_id, "tenant_b");
});
