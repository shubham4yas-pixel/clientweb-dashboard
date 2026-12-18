# ClientWeb Phase 3: Production Schema & Migration Compatibility Preflight

**Target Migration:** `docs/migrations/004_retention_platform_foundation.sql`  
**Audit Sources of Truth:** `docs/architecture/production_schema_audit.json` plus operator-verified role attributes, `column_privileges`, `routine_privileges`, and `public` `existing_triggers = null` results  
**Environment:** Existing ClientWeb Supabase Project (`PostgreSQL 17.12 on aarch64-unknown-linux-gnu`)  
**Target:** The existing ClientWeb Supabase project only. No second Supabase project is part of this plan.  
**Status:** **STATIC PREFLIGHT UPDATED; NOT EXECUTED** *(Architecture closure changed the unexecuted additive migration and matching audit; this document is not execution authorization)*

> **Verification Scope Distinction**  
> All findings below compare `docs/migrations/004_retention_platform_foundation.sql` against the read-only JSON catalog output from production and static/simulator tests. **Actual DDL execution on the hosted PostgreSQL 17.12 instance has not been performed yet.**

---

## 1. Actual Production Schema Findings

From `docs/architecture/production_schema_audit.json`:

1. **Engine Version:** `PostgreSQL 17.12` (supports `gen_random_uuid()`, column-scoped `ON DELETE SET NULL (<column>)`, partial unique indexes, and `SECURITY DEFINER SET search_path = public, pg_temp`).
2. **Existing `public` Tables (8 inspected, all `rowsecurity = true`):**
   - `public.clients`: `id text PRIMARY KEY`, `business_name text NOT NULL`, `whatsapp_phone_number_id text UNIQUE`, `created_at timestamptz`, `ai_instructions text`.
   - `public.business_users`: `id uuid PRIMARY KEY`, `user_id uuid NOT NULL -> auth.users(id) ON DELETE CASCADE`, `client_id text NOT NULL -> clients(id) ON DELETE CASCADE`, `role text NOT NULL DEFAULT 'owner'` with `CHECK (role = ANY (ARRAY['owner', 'admin', 'staff']))`, `UNIQUE (user_id, client_id)` backed by `business_users_user_id_client_id_key`.
   - `public.client_settings`: `client_id text PRIMARY KEY -> clients(id) ON DELETE CASCADE`, `business_type`, `response_scope`, `fallback_message`, `enabled_features jsonb`, `settings jsonb`, `created_at`, `updated_at`.
   - `public.whatsapp_messages`: `id uuid PRIMARY KEY`, `client_id text NOT NULL DEFAULT 'default' -> clients(id)` *(no `ON DELETE CASCADE`)*, `wa_id text NOT NULL`, `role text NOT NULL CHECK (role IN ('user', 'assistant'))`, `content text NOT NULL`, `wa_message_id text UNIQUE`, `created_at timestamptz NOT NULL`, index `idx_whatsapp_messages_lookup (client_id, wa_id, created_at DESC)`.
   - `public.customer_memory`: `id uuid PRIMARY KEY`, `client_id text NOT NULL -> clients(id) ON DELETE CASCADE`, `wa_id text NOT NULL`, `memory text NOT NULL`, `metadata jsonb NOT NULL`, `created_at`, `updated_at`, `UNIQUE (client_id, wa_id)` (`unique_customer_business_memory`), plus `idx_customer_memory_lookup (client_id, wa_id)`.
   - `public.whatsapp_message_jobs`: 25 columns matching `docs/cloudflare-worker-audit/migrations/001_queue_job_claiming.sql`, `client_id text NOT NULL -> clients(id)` *(no `ON DELETE CASCADE`)*, `UNIQUE (wa_message_id)`.
   - `public.demo_leads` & `public.platform_admins`: matching `docs/migrations/002_demo_leads.sql`.
   - *Note:* `sales_*` tables from `docs/migrations/003_sales_agent.sql` are not present in production.
   - *Note:* None of the 25 currently proposed retention tables are intended to pre-exist in production; confirm against the current standalone audit before any future migration review.
3. **Existing Functions (`public` schema, 8 functions):**
   - `claim_whatsapp_message_job`, `complete_whatsapp_message_job`, `enqueue_whatsapp_message_job`, `fail_whatsapp_message_job`, `mark_whatsapp_job_queued`, `record_whatsapp_inbound_saved`, `record_whatsapp_reply_sent`, and `is_platform_lead_admin`.
   - **Zero naming collisions** with `004`'s proposed functions (`is_workspace_member(text)`, `is_workspace_admin(text)`, `set_retention_updated_at()`, `prevent_retention_client_id_change()`).
4. **Existing RLS Policies:**
   - All 8 tables have RLS enabled (`rowsecurity = true`).
   - `business_users`, `clients`, `client_settings`, `whatsapp_messages`, `customer_memory` restrict `authenticated` rows via `business_users` (`owner`/`admin` for `clients`/`client_settings` writes; `SELECT` for members).
   - `demo_leads` restricts `SELECT`/`UPDATE` via `is_platform_lead_admin()`.
   - `platform_admins` and `whatsapp_message_jobs` have zero `authenticated` or `anon` policies.

---

## 2. Table-by-Table Compatibility Matrix (Original 14-Table Core)

> This matrix describes the original core tables only. Migration 004 has since been expanded additively to 25 tables. Use `docs/migrations/004_pre_migration_audit.sql` for the full current inventory, relationships and catalog conflicts.

| # | Proposed Table | FK Targets & Types | Existing Name Collision? | RLS & Grants Compatibility | Verdict |
| --- | --- | --- | --- | --- | --- |
| 1 | `integration_connections` | `client_id text -> clients(id) ON DELETE CASCADE` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |
| 2 | `integration_credentials` | `client_id text -> clients(id)`, `(connection_id, client_id) -> integration_connections` | None | `REVOKE ALL` from `PUBLIC, anon, authenticated`; `service_role` only | **Compatible** |
| 3 | `integration_webhooks` | `client_id text -> clients(id)`, `(connection_id, client_id, provider) -> integration_connections` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |
| 4 | `integration_sync_jobs` | `client_id text -> clients(id)`, `(connection_id, client_id) -> integration_connections` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |
| 5 | `customer_profiles` | `client_id text -> clients(id)`, self-FK `(merged_into_profile_id, client_id)` column-scoped `ON DELETE SET NULL` | None | `SELECT` for members; column-scoped `UPDATE` for `is_workspace_admin(client_id)` | **Compatible** |
| 6 | `customer_identities` | `client_id text -> clients(id)`, `(customer_profile_id, client_id) -> customer_profiles` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |
| 7 | `customer_events` | `client_id text -> clients(id)`, column-scoped `ON DELETE SET NULL` to `customer_profiles` & `integration_connections` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |
| 8 | `customer_segments` | `client_id text -> clients(id) ON DELETE CASCADE` | None | `SELECT` for members; `INSERT/UPDATE/DELETE` for `is_workspace_admin(client_id)` | **Compatible** |
| 9 | `customer_segment_memberships` | `client_id text -> clients(id)`, composite FKs to `customer_segments` & `customer_profiles` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |
| 10 | `commerce_orders` | `client_id text -> clients(id)`, `(customer_profile_id, client_id)`, `(connection_id, client_id, provider)` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |
| 11 | `automation_workflows` | `client_id text -> clients(id) ON DELETE CASCADE` | None | `SELECT` for members; `INSERT/UPDATE/DELETE` for `is_workspace_admin(client_id)` | **Compatible** |
| 12 | `automation_runs` | `client_id text -> clients(id)`, cascade from `automation_workflows`, column-scoped `SET NULL` on `customer_profiles` & `customer_events` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |
| 13 | `automation_step_logs` | `client_id text -> clients(id)`, `(run_id, client_id) -> automation_runs` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |
| 14 | `analytics_daily_rollups` | `client_id text -> clients(id) ON DELETE CASCADE` | None | `SELECT` for `is_workspace_member(client_id)`; writes `service_role` only | **Compatible** |

---

## 3. Security, Role & Permission Findings

1. **Security Helper Functions Match Production `business_users` Exactly:**
   - `public.is_workspace_member(p_client_id text)` checks `auth.uid() IS NOT NULL AND p_client_id IS NOT NULL AND btrim(p_client_id) <> ''` and joins `public.business_users(user_id, client_id)`.
   - `public.is_workspace_admin(p_client_id text)` checks `lower(btrim(bu.role)) IN ('owner', 'admin')`, matching production `business_users_role_check` (`'owner'`, `'admin'`, `'staff'`).
   - Production's existing `business_users_user_id_client_id_key` (`UNIQUE (user_id, client_id)`) directly accelerates both predicates with an index lookup.
2. **Verified Role Attributes, Column Privileges, & Routine Privileges Comparison:**
   - **Role Attributes (`pg_roles`):**
     - `anon`: `rolbypassrls = false` (matches `004`: zero grants and zero RLS policies for `anon`).
     - `authenticated`: `rolbypassrls = false` (all `004` reads/writes from `authenticated` must satisfy both explicit grants and `is_workspace_member` / `is_workspace_admin` RLS policies).
     - `service_role`: `rolbypassrls = true` (confirmed safe: backend/Worker operations on `004` tables use `service_role`, bypassing RLS while still obeying composite FKs, check constraints, unique constraints, and `prevent_retention_client_id_change()`).
   - **Table & Column Privileges (`table_privileges` + `column_privileges`):**
     - Production has **zero** `PUBLIC` or `anon` grants; `authenticated` has restricted `SELECT` plus selected `INSERT`/`UPDATE` column privileges (`clients`, `client_settings`, `demo_leads`); `service_role` has operational privileges across existing tables.
     - Migration `004` revokes browser privileges across all 25 proposed tables, grants no authenticated access to credentials, consent evidence, webhook deliveries or dispatch evidence, uses column-scoped profile updates, admin-gated CRUD on segments/workflows, member SELECT on the operational read tables, and service-role grants according to table purpose. Consent evidence is `SELECT, INSERT` only for `service_role`; the credential vault, raw delivery ledger and dispatch ledger are service-role-only.
   - **Routine Privileges (`routine_privileges`):**
     - Production has **zero** `PUBLIC` or `anon` `EXECUTE` grants; `is_platform_lead_admin` grants `EXECUTE` to `authenticated` and `service_role`; existing WhatsApp backend functions grant `EXECUTE` to `service_role`.
     - Migration `004` helper functions `is_workspace_member(text)` and `is_workspace_admin(text)` follow the exact `is_platform_lead_admin` pattern (`REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated, service_role;`).
3. **Evaluation & Additive SQL Correction for Trigger Functions (`004` lines 99–103):**
   - `public.set_retention_updated_at()` and `public.prevent_retention_client_id_change()` are `RETURNS trigger` functions (`SECURITY INVOKER`, `SET search_path = public, pg_temp`). In PostgreSQL, newly created functions receive `EXECUTE` for `PUBLIC` by default unless restricted by schema default ACLs, which would introduce `PUBLIC`/`anon`/`authenticated` `EXECUTE` entries in `information_schema.routine_privileges` contrary to production's zero-`PUBLIC`/zero-`anon` standard.
   - Furthermore, PostgreSQL checks `EXECUTE` privilege on a trigger function **only at `CREATE TRIGGER` time** (executed by the migration owner `postgres`), not when `authenticated` or `service_role` executes `INSERT`/`UPDATE`/`DELETE` DML.
   - **Correction applied in `004`:** Added explicit `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon, authenticated; GRANT EXECUTE ON FUNCTION ... TO service_role;` for both trigger functions so all backend functions align strictly with production's existing WhatsApp routine ACLs while leaving DML triggers fully functional for `authenticated`.
4. **Protection of Existing Production Data & Auth:**
   - Verified `004` executes **zero** `REVOKE`, `GRANT`, `ALTER`, `DROP`, `CREATE POLICY`, or `DROP POLICY` statements on `clients`, `business_users`, `client_settings`, `whatsapp_messages`, `customer_memory`, `whatsapp_message_jobs`, `demo_leads`, `platform_admins`, existing functions, or `auth.*`.
   - Verified `004` alters zero WhatsApp messages, customer memory rows, workspace IDs, or user roles.

---

## 4. Existing Database Dependencies, Identified Conflicts & Remaining Uncertainties

### Existing Database Dependencies
1. **`public.clients(id text)`**: All 25 proposed retention tables are tenant-scoped to `public.clients(id)` directly and/or through composite `(id, client_id[, provider, currency])` foreign keys. `clients.id` is confirmed `text NOT NULL PRIMARY KEY` (`clients_pkey`).
2. **`public.business_users(user_id uuid, client_id text, role text)`**: `is_workspace_member(text)` and `is_workspace_admin(text)` rely on `business_users` and its existing `UNIQUE (user_id, client_id)` constraint (`business_users_user_id_client_id_key`) plus `role IN ('owner', 'admin', 'staff')`.
3. **`auth.uid()` & `auth.users`**: Helper functions evaluate `auth.uid()` from Supabase Auth; `004` adds no foreign keys to `auth.users`.
4. **PostgreSQL 17.12 Built-ins**: Relies on `gen_random_uuid()`, `SECURITY DEFINER SET search_path = public, pg_temp`, partial unique indexes, and column-scoped `ON DELETE SET NULL (<column>)` (supported since PostgreSQL 15; confirmed running 17.12).

### Identified Migration Conflicts
- **Table, Constraint, Index, Function, Policy, and Trigger Collisions in `public`:** The original audit reviewed the earlier 14-table draft. Re-check all 25 proposed table names, 42 named indexes, 63 foreign keys, 28 policies, 6 functions and 42 triggers using the current standalone audit; do not carry forward the earlier collision conclusion without a fresh run.

### Migration & Operational Risks
1. **Locking During Execution (estimate requires re-review):** The current 25-table migration adds client and composite foreign keys and may take locks on referenced tables while DDL runs. Reassess lock duration and write impact for the complete current migration in a representative environment; do not rely on the earlier 14-table estimate.
2. **Legacy `clients` Hard-Delete Behavior (Informational):** In production, `whatsapp_messages_client_id_fkey` and `whatsapp_message_jobs_client_id_fkey` do **not** have `ON DELETE CASCADE`, whereas `004` tables do. Hard-deleting a `clients` row with existing WhatsApp messages will still be blocked by those legacy FKs (safe safeguard).
3. **Partial Unique Index + PostgREST Upserts (Future Code Note):** `integration_connections` and `customer_profiles` use partial unique indexes (`WHERE ...`), which PostgREST `?on_conflict=` cannot target directly. Future Phase 4 write code must use SQL RPCs or explicit lookup + `INSERT`/`UPDATE`.

### Verified Audit Summary vs. Live Execution Scope

- **Verified against Production Catalogs:** PostgreSQL `17.12`, 8 `public` tables (`rowsecurity = true`), 76 columns, 25 constraints, 22 indexes, 10 policies, 118 `table_privileges`, 8 `existing_functions`, `role_attributes` (`anon`/`authenticated` `rolbypassrls = false`, `service_role` `rolbypassrls = true`), `column_privileges` (zero `PUBLIC`/`anon`, scoped `authenticated`, operational `service_role`), `routine_privileges` (zero `PUBLIC`/`anon`, `is_platform_lead_admin` -> `authenticated, service_role`, WhatsApp functions -> `service_role`), and `existing_triggers = null` for `trigger_schema = 'public'`.
- **Remaining Operational Boundaries (Non-Blocking):**
  - `existing_triggers = null` confirms zero trigger collisions inside `trigger_schema = 'public'` only; it does not enumerate internal triggers in `auth.*` or `storage.*` (none of which `004` touches).
  - Live PostgreSQL DDL execution (`BEGIN; ... COMMIT;`) has **not** been run against production; readiness below is based on complete catalog compatibility and static/simulator tests.

---

## 5. SQL Changes Applied in Migration `004`

Added the following strictly additive privilege hardening statements in `docs/migrations/004_retention_platform_foundation.sql` right after `prevent_retention_client_id_change()` (no existing production tables, columns, functions, or policies were modified):

```sql
REVOKE ALL ON FUNCTION public.set_retention_updated_at() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_retention_updated_at() TO service_role;

REVOKE ALL ON FUNCTION public.prevent_retention_client_id_change() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_retention_client_id_change() TO service_role;
```

---

## 6. Transaction, Execution Order & Rollback

- **Transactional Atomicity:** `004_retention_platform_foundation.sql` runs inside a single `BEGIN; ... COMMIT;` block and contains no non-transactional commands (`CREATE INDEX CONCURRENTLY`, `VACUUM`, `ALTER TYPE`). Any failure rolls back the entire migration cleanly.
- **Prerequisites:**
  1. Ensure a Supabase database backup/point-in-time snapshot is available.
  2. Obtain explicit operator approval and execute `docs/migrations/004_retention_platform_foundation.sql` during a low-traffic window in the Supabase SQL Editor.
- **Rollback Strategy & Limitations:**
  - The current unexecuted migration adds 25 tables and 6 functions, 42 triggers and 42 named indexes. Any rollback requires a separate dependency-aware review, preserves production objects, and must consider any consent or customer data written after migration. Do not assume broad `CASCADE` is clean.
  - *Limitation:* Once later phases write live rows into any of the 25 new tables, removing them discards retention data (though legacy `whatsapp_messages` and `customer_memory` remain intact).

---

## 7. Post-Execution Verification Queries & App Retest Checklist

The original catalog query blocks in this section were replaced by a migration-matched standalone audit. Use `docs/migrations/004_pre_migration_audit.sql` for the complete current pre-migration catalog review. It checks the existing production baseline and all 25 proposed tables, constraint counts/definitions, RLS and 28 policies, 42 named indexes, 63 foreign keys, 6 functions and privileges, 42 triggers/definitions, plus table/column grants. Every statement is SELECT-only. Review all results; the file is not an execution script and does not prove the migration was applied.

After any separately authorized migration, independently verify those same objects in the live catalog and then retest:

- Inbound WhatsApp webhook → existing Cloudflare Worker → `whatsapp_messages` + `customer_memory` → outbound reply.
- Auth login and workspace switching.
- `/overview`, `/conversations`, `/customers`, `/knowledge-base`, `/ai-assistant`, `/whatsapp`, `/business-settings`, and `/account-settings`.
- `/leads` platform-admin isolation, `/api/demo-request`, and `/api/health`.

No SQL or production access was performed for this architecture work. PostgreSQL runtime behavior remains unverified for the expanded migration.

---

## 8. Existing ClientWeb Project Readiness Verdict

**Verdict: `STATIC REVIEW REQUIRED FOR CURRENT EXPANDED MIGRATION; NOT AUTHORIZED OR EXECUTED`**  
The sole target is the existing ClientWeb Supabase project. Refresh the read-only catalog checks using `docs/migrations/004_pre_migration_audit.sql`, compare results against the complete current migration, and take a recoverable backup/snapshot before any separately authorized execution. After execution, independently verify the same inventory. These documents do not authorize execution. No second Supabase project is to be created or used.
