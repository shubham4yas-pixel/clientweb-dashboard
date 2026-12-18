import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const typescript = require("typescript");
const safetySource = fs.readFileSync(
  path.join(projectRoot, "src/lib/retention/dispatch-safety.ts"),
  "utf8",
);
assert.match(safetySource, /^import "server-only";/m);
const compiledSafety = typescript.transpileModule(safetySource, {
  compilerOptions: {
    module: typescript.ModuleKind.ESNext,
    target: typescript.ScriptTarget.ES2022,
  },
}).outputText.replace(/^import ["']server-only["'];?\s*$/m, "");
const safetyModule = await import(
  `data:text/javascript;base64,${Buffer.from(compiledSafety).toString("base64")}`,
);
const { evaluateOutboundDispatchSafety } = safetyModule;

function tableConstraintInventory(sql) {
  const inventory = new Map();
  const declaration = /CREATE TABLE IF NOT EXISTS public\.(\w+)\s*\(/gi;
  for (const match of sql.matchAll(declaration)) {
    const name = match[1];
    let position = match.index + match[0].length;
    let depth = 1;
    let inString = false;
    let start = position;
    const parts = [];
    while (position < sql.length && depth > 0) {
      const character = sql[position];
      if (inString) {
        if (character === "'") {
          if (sql[position + 1] === "'") {
            position += 2;
            continue;
          }
          inString = false;
        }
      } else if (character === "'") {
        inString = true;
      } else if (character === "(") {
        depth += 1;
      } else if (character === ")") {
        depth -= 1;
        if (depth === 0) {
          parts.push(sql.slice(start, position));
          break;
        }
      } else if (character === "," && depth === 1) {
        parts.push(sql.slice(start, position));
        start = position + 1;
      }
      position += 1;
    }
    const counts = { primary: 0, unique: 0, check: 0, foreign: 0 };
    for (const part of parts) {
      if (/\bPRIMARY\s+KEY\b/i.test(part)) counts.primary += 1;
      if (/\bUNIQUE\b/i.test(part)) counts.unique += 1;
      if (/\bCHECK\s*\(/i.test(part)) counts.check += 1;
      if (/\bREFERENCES\b|\bFOREIGN\s+KEY\b/i.test(part)) counts.foreign += 1;
    }
    inventory.set(name, counts);
  }
  return inventory;
}

function validInput(overrides = {}) {
  return {
    clientId: "tenant_a",
    customerProfileId: "profile_a",
    channel: "whatsapp",
    purpose: "marketing",
    consentEvidence: {
      id: "consent_a",
      clientId: "tenant_a",
      customerProfileId: "profile_a",
      channel: "whatsapp",
      consentPurpose: "marketing",
      status: "granted",
      isLatestForChannelAndPurpose: true,
    },
    channelPermissionAllowed: true,
    suppressed: false,
    unsubscribed: false,
    workflow: {
      clientId: "tenant_a",
      status: "active",
      versionApprovalStatus: "approved",
      requiresManualApproval: true,
      manualApprovalPresent: true,
    },
    quietHours: null,
    frequencyCap: { maxActions: 3, windowSeconds: 86400, observedActions: 1 },
    idempotencyKey: "tenant_a:run_a:step_0",
    duplicateDispatchExists: false,
    provider: {
      id: "whatsapp_cloud_api",
      clientId: "tenant_a",
      connectionId: null,
      status: "connected",
      healthStatus: "healthy",
      capabilityStatus: "verified",
      conditionalEligibilityVerified: false,
    },
    now: new Date("2026-12-18T12:00:00.000Z"),
    ...overrides,
  };
}

test("dispatch safety allows a complete same-tenant, evidenced, approved case without sending", () => {
  assert.deepEqual(evaluateOutboundDispatchSafety(validInput()), { allowed: true, failures: [] });
});

test("marketing and transactional dispatch require matching latest channel-purpose consent evidence", () => {
  const transactional = validInput({
    purpose: "transactional",
    consentEvidence: {
      ...validInput().consentEvidence,
      consentPurpose: "service",
    },
  });
  assert.equal(evaluateOutboundDispatchSafety(transactional).allowed, true);

  const wrongPurpose = validInput({
    purpose: "transactional",
    consentEvidence: validInput().consentEvidence,
  });
  assert.ok(evaluateOutboundDispatchSafety(wrongPurpose).failures.includes("missing_or_stale_consent"));

  for (const evidence of [
    null,
    { ...validInput().consentEvidence, status: "revoked" },
    { ...validInput().consentEvidence, isLatestForChannelAndPurpose: false },
    { ...validInput().consentEvidence, channel: "email" },
  ]) {
    assert.ok(evaluateOutboundDispatchSafety(validInput({ consentEvidence: evidence })).failures.includes("missing_or_stale_consent"));
  }
});

test("tenant mismatch, channel permission, suppression and unsubscribe checks fail closed", () => {
  const cases = [
    [validInput({ workflow: { ...validInput().workflow, clientId: "tenant_b" } }), "tenant_mismatch"],
    [validInput({ channelPermissionAllowed: null }), "channel_permission_denied"],
    [validInput({ suppressed: true }), "suppressed"],
    [validInput({ unsubscribed: true }), "unsubscribed"],
  ];
  for (const [input, reason] of cases) {
    assert.ok(evaluateOutboundDispatchSafety(input).failures.includes(reason));
  }
});

test("workflow active state, immutable-version approval and manual approval are required", () => {
  const cases = [
    [validInput({ workflow: { ...validInput().workflow, status: "paused" } }), "workflow_not_active"],
    [validInput({ workflow: { ...validInput().workflow, versionApprovalStatus: "pending" } }), "workflow_version_not_approved"],
    [validInput({ workflow: { ...validInput().workflow, manualApprovalPresent: false } }), "manual_approval_missing"],
  ];
  for (const [input, reason] of cases) {
    assert.ok(evaluateOutboundDispatchSafety(input).failures.includes(reason));
  }
});

test("quiet hours handle timezone conversion, overnight windows and invalid configuration", () => {
  const base = validInput({
    now: new Date("2026-12-18T21:00:00.000Z"),
    quietHours: { timezone: "UTC", start: "20:00", end: "22:00" },
  });
  assert.ok(evaluateOutboundDispatchSafety(base).failures.includes("inside_quiet_hours"));
  assert.ok(!evaluateOutboundDispatchSafety({
    ...base,
    now: new Date("2026-12-18T12:00:00.000Z"),
    quietHours: { timezone: "UTC", start: "22:00", end: "06:00" },
  }).failures.includes("inside_quiet_hours"));
  assert.ok(evaluateOutboundDispatchSafety({
    ...base,
    quietHours: { timezone: "Unknown/Zone", start: "20:00", end: "22:00" },
  }).failures.includes("invalid_quiet_hours"));
  assert.ok(evaluateOutboundDispatchSafety({
    ...base,
    quietHours: { timezone: "UTC", start: "20:00", end: "20:00" },
  }).failures.includes("invalid_quiet_hours"));
});

test("frequency caps and duplicate idempotency keys block repeated work", () => {
  assert.ok(evaluateOutboundDispatchSafety(validInput({
    frequencyCap: { maxActions: 2, windowSeconds: 3600, observedActions: 2 },
  })).failures.includes("frequency_cap_exceeded"));
  assert.ok(evaluateOutboundDispatchSafety(validInput({ frequencyCap: null })).failures.includes("invalid_frequency_cap"));
  assert.ok(evaluateOutboundDispatchSafety(validInput({ duplicateDispatchExists: true })).failures.includes("duplicate_dispatch"));
  assert.ok(evaluateOutboundDispatchSafety(validInput({ idempotencyKey: " " })).failures.includes("duplicate_dispatch"));
});

test("provider readiness requires connected healthy status and verified or eligible conditional capability", () => {
  const cases = [
    { status: "disconnected" },
    { healthStatus: "degraded" },
    { capabilityStatus: "unverified" },
    { capabilityStatus: "conditional", conditionalEligibilityVerified: false },
    { id: "klaviyo", connectionId: null },
  ];
  for (const changes of cases) {
    const input = validInput({ provider: { ...validInput().provider, ...changes } });
    assert.ok(evaluateOutboundDispatchSafety(input).failures.includes("provider_not_ready"));
  }
  const eligible = validInput({ provider: {
    ...validInput().provider,
    id: "klaviyo",
    connectionId: "conn_a",
    capabilityStatus: "conditional",
    conditionalEligibilityVerified: true,
  } });
  assert.equal(evaluateOutboundDispatchSafety(eligible).allowed, true);
});

test("canonical retention trigger vocabulary matches migration and audit inventory is complete and read-only", () => {
  const types = fs.readFileSync(path.join(projectRoot, "src/lib/retention/types.ts"), "utf8");
  const migration = fs.readFileSync(path.join(projectRoot, "docs/migrations/004_retention_platform_foundation.sql"), "utf8");
  const audit = fs.readFileSync(path.join(projectRoot, "docs/migrations/004_pre_migration_audit.sql"), "utf8");
  const tables = [...migration.matchAll(/CREATE TABLE IF NOT EXISTS public\.(\w+)/g)].map((match) => match[1]);
  const auditTableBlock = audit.match(/WITH expected\(table_name,expected_foreign_keys\) AS \(VALUES([\s\S]*?)\)\s*SELECT/)?.[1] ?? "";
  const auditedTables = [...auditTableBlock.matchAll(/\('([a-z_]+)'\s*,\s*\d+\)/g)].map((match) => match[1]);
  assert.deepEqual([...auditedTables].sort(), [...tables].sort());

  const parsedCounts = tableConstraintInventory(migration);
  const constraintBlock = audit.match(/WITH expected\(table_name,primary_keys,unique_constraints,check_constraints,foreign_keys\) AS \(VALUES([\s\S]*?)\), actual AS/)?.[1] ?? "";
  const auditedConstraintCounts = new Map([...constraintBlock.matchAll(/\('([a-z_]+)'\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\)/g)].map((match) => [
    match[1], { primary: Number(match[2]), unique: Number(match[3]), check: Number(match[4]), foreign: Number(match[5]) },
  ]));
  assert.deepEqual([...auditedConstraintCounts.keys()].sort(), [...parsedCounts.keys()].sort());
  for (const [table, counts] of parsedCounts) assert.deepEqual(auditedConstraintCounts.get(table), counts, table);

  const migrationIndexes = [...migration.matchAll(/CREATE (?:UNIQUE )?INDEX IF NOT EXISTS\s+(\w+)/gi)].map((match) => match[1]);
  const auditIndexBlock = audit.match(/WITH expected\(index_name\) AS \(VALUES([\s\S]*?)\)\s*SELECT/)?.[1] ?? "";
  const auditIndexes = [...auditIndexBlock.matchAll(/\('([a-z_]+)'\)/g)].map((match) => match[1]);
  assert.deepEqual([...auditIndexes].sort(), [...migrationIndexes].sort());

  const migrationFunctions = [...migration.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)].map((match) => match[1]);
  const auditFunctionBlock = audit.match(/WITH expected\(signature\) AS \(VALUES([\s\S]*?)\)\s*SELECT/)?.[1] ?? "";
  const auditFunctions = [...auditFunctionBlock.matchAll(/public\.([a-z_]+)\(/g)].map((match) => match[1]);
  assert.deepEqual([...auditFunctions].sort(), [...migrationFunctions].sort());
  assert.equal(migrationFunctions.length, 6);

  const policyBlock = audit.match(/WITH expected\(table_name,policy_name,policy_command,using_expression,check_expression\) AS \(VALUES([\s\S]*?)\)\s*SELECT/)?.[1] ?? "";
  assert.equal([...policyBlock.matchAll(/\('[a-z_]+',\s*'[^']+'/g)].length, 28);
  const updatedTables = migration.match(/updated_at_tables text\[\] := ARRAY\[([\s\S]*?)\];/)?.[1]
    .match(/'([a-z_]+)'/g)?.map((value) => value.slice(1, -1)) ?? [];
  const immutableTables = migration.match(/immutable_client_tables text\[\] := ARRAY\[([\s\S]*?)\];/)?.[1]
    .match(/'([a-z_]+)'/g)?.map((value) => value.slice(1, -1)) ?? [];
  const auditTriggerCte = audit.match(/WITH updated_at_tables\(table_name\) AS \(VALUES([\s\S]*?)\), immutable_tables\(table_name\) AS \(VALUES([\s\S]*?)\), expected\(table_name,trigger_name,trigger_function\)/);
  const auditUpdatedTables = auditTriggerCte?.[1].match(/'([a-z_]+)'/g)?.map((value) => value.slice(1, -1)) ?? [];
  const auditImmutableTables = auditTriggerCte?.[2].match(/'([a-z_]+)'/g)?.map((value) => value.slice(1, -1)) ?? [];
  assert.deepEqual([...auditUpdatedTables].sort(), [...updatedTables].sort());
  assert.deepEqual([...auditImmutableTables].sort(), [...immutableTables].sort());
  assert.equal(updatedTables.length + immutableTables.length + 1, 42);
  assert.match(audit, /trg_automation_workflow_versions_protect_published/);
  const triggers = types.match(/CANONICAL_RETENTION_TRIGGERS\s*=\s*\[([\s\S]*?)\]\s+as const/)?.[1]
    .match(/["']([^"']+)["']/g)?.map((value) => value.slice(1, -1));
  const sqlTriggerBlock = migration.match(/trigger_type text NOT NULL\s+CHECK\s*\(trigger_type IN\s*\(([\s\S]*?)\)\)/)?.[1];
  const sqlTriggers = sqlTriggerBlock?.match(/["']([^"']+)["']/g)?.map((value) => value.slice(1, -1));
  assert.deepEqual(triggers, sqlTriggers);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.integration_webhook_deliveries/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.automation_dispatch_ledger/);
  assert.match(migration, /idx_integration_sync_jobs_claim/);
  assert.match(migration, /protect_published_automation_workflow_version/);
  assert.match(migration, /REVOKE ALL ON TABLE public\.automation_dispatch_ledger FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.automation_dispatch_ledger TO service_role/);
  assert.match(audit, /25 tables, 42 named indexes, 63 foreign keys, 28 policies,/);
  assert.match(audit, /automation_dispatch_ledger/);
  assert.match(audit, /pg_get_triggerdef/);

  const statements = audit.replace(/--.*$/gm, "").replace(/'(?:''|[^'])*'/g, "''")
    .split(";").map((statement) => statement.trim()).filter(Boolean);
  assert.ok(statements.length >= 25);
  for (const statement of statements) {
    assert.match(statement, /^(SELECT|WITH)\b/i);
    assert.doesNotMatch(statement, /\b(CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|TRUNCATE|CALL|DO)\b/i);
  }
});
