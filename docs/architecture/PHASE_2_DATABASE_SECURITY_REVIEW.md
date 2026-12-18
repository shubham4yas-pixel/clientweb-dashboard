# ClientWeb Phase 2: Database & Security Review

**Target Migration:** `docs/migrations/004_retention_platform_foundation.sql`  
**Scope:** Retention Platform Database Correctness, Multi-Tenant Security, Backfill Strategy, and Existing ClientWeb Supabase Project Readiness  
**Status:** Historical review snapshot; superseded by the current Phase 3 preflight (migration not executed)  

> **Historical review:** This report predates the final architecture-closure findings. Its earlier “None remaining” conclusion is superseded. The current unexecuted migration adds separate webhook-delivery and outbound-dispatch ledgers, sync-job lease recovery and database-enforced approved-version immutability. Use the current Phase 3 preflight and standalone audit for present-day inventory.

---

## 1. Executive Summary & Production Safety Verification

The migration version reviewed in this historical assessment added 23 tenant-scoped PostgreSQL tables supporting ClientWeb's Integration Centre, Unified Customer Intelligence, Retention Automation Centre, and Analytics Rollups. The current unexecuted migration has since been expanded to 25 tables; older 14-table references in this historical review describe the initial draft only.

### Production Protection Verification
- **Zero existing table mutations:** No `ALTER TABLE`, `DROP`, `TRUNCATE`, or `RENAME` statements exist against `clients`, `client_settings`, `business_users`, `whatsapp_messages`, `customer_memory`, `whatsapp_message_jobs`, `demo_leads`, `platform_admins`, or `sales_*`.
- **Correct primary key / foreign key typing:** All new `client_id` columns are `text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE`, matching the live `public.clients(id text)` schema rather than assuming `uuid`.
- **Cloudflare Worker untouched:** Existing WhatsApp message processing, queues, secrets, and `001_queue_job_claiming.sql` remain unmodified.
- **Auth & existing RLS untouched:** Existing `business_users` and `demo_leads` / `sales_*` policies remain unchanged; the new retention tables use isolated predicates `public.is_workspace_member(text)` and `public.is_workspace_admin(text)`.

---

## 2. Audit Findings & Remediation Summary

### Critical Findings
The earlier nullable-FK issue was corrected with PostgreSQL 15+ column-scoped `ON DELETE SET NULL (<nullable_column>)`. That historical conclusion does not cover the later findings: webhook deliveries, recoverable sync leases, immutable approved versions and the full dispatch safety contract are addressed in the current architecture closure and remain unexecuted.

### High Findings (Fixed Before Operator Review)

1. **[HIGH-01 — Fixed] Overly Permissive Browser Write Grants on System & Operational Tables**
   - **Original Issue:** `integration_connections`, `integration_webhooks`, `integration_sync_jobs`, `customer_identities`, `customer_segment_memberships`, and all columns of `customer_profiles` previously granted `INSERT`, `UPDATE`, and `DELETE` to `authenticated` admins via RLS. A compromised or direct PostgREST request by an authenticated workspace admin could spoof `status = 'connected'`, forge `verified = true` on identities, alter `cursor_state` / `records_processed`, or inflate `total_orders` / `lifetime_value_cents`.
   - **Resolution:**
     - Restricted `integration_connections`, `integration_webhooks`, `integration_sync_jobs`, `customer_identities`, and `customer_segment_memberships` to `SELECT` only for `authenticated` (`is_workspace_member(client_id)`), reserving all writes for trusted server/worker code via `service_role`.
     - Restricted `customer_profiles` `authenticated` writes to column-level `GRANT UPDATE (display_name, first_name, last_name, locale, timezone, communication_preference, preferences, attributes, updated_at)` gated by `is_workspace_admin(client_id)`.

2. **[HIGH-02 — Fixed] Cross-Provider Foreign Key Mismatch on Webhooks & Commerce Orders**
   - **Original Issue:** `integration_webhooks` and `commerce_orders` referenced `integration_connections(id, client_id)` without including `provider`, permitting a Shopify webhook or order row to reference a Klaviyo connection within the same tenant. `commerce_orders.provider` also lacked a provider `CHECK` constraint.
   - **Resolution:** Added `UNIQUE (id, client_id, provider)` on `integration_connections` and updated `integration_webhooks` and `commerce_orders` foreign keys to `(connection_id, client_id, provider)`, plus an explicit `provider` `CHECK` constraint on `commerce_orders`.

3. **[HIGH-03 — Fixed] Blank-String Deduplication & Self-Merge Loop Risks**
   - **Original Issue:** `customer_identities.normalized_value`, `customer_events.idempotency_key`, `automation_runs.idempotency_key`, `commerce_orders.external_order_id`, and `integration_connections.external_account_id` allowed empty/whitespace strings (`""`), which could collapse distinct records or bypass idempotency. `customer_profiles.merged_into_profile_id` also lacked a self-reference guard (`merged_into_profile_id <> id`).
   - **Resolution:** Added explicit non-empty `btrim(...) <> ''` and length `CHECK` constraints across all identity, idempotency, account, and currency fields, and added `CHECK (merged_into_profile_id IS NULL OR merged_into_profile_id <> id)` on `customer_profiles`.

### Medium Findings (Fixed / Recommended)

4. **[MEDIUM-01 — Fixed] Cross-Tenant `client_id` Reassignment by Dual-Workspace Admins**
- **Resolution:** Added `public.prevent_retention_client_id_change()` `BEFORE UPDATE` triggers across all tenant-owned retention tables so `client_id` is strictly immutable after insert even for a user who holds `admin` role in two different workspaces.

5. **[MEDIUM-02 — Fixed] Non-Idempotent Step Logs & Missing `updated_at` on `automation_runs`**
   - **Resolution:** Added `attempt_number` + `UNIQUE (run_id, step_index, attempt_number)` to `automation_step_logs` and `updated_at` + trigger to `automation_runs`.

6. **[MEDIUM-03 — Fixed] Sentinel String Collision in `integration_connections` Uniqueness**
   - **Resolution:** Replaced `COALESCE(external_account_id, 'default')` with two disjoint partial unique indexes: `(client_id, provider) WHERE external_account_id IS NULL` and `(client_id, provider, external_account_id) WHERE external_account_id IS NOT NULL`.

7. **[MEDIUM-04 — Fixed] Empty `p_client_id` Guard in RLS Predicates**
   - **Resolution:** Added `btrim(p_client_id) <> ''` inside both `is_workspace_member(text)` and `is_workspace_admin(text)`.

8. **[MEDIUM-05 — Operational Note] 50,000-Message Dashboard Query Cap & Base Table Indexes**
   - **Status:** Intentionally excluded from `004` to avoid holding locks on active `whatsapp_messages` / `customer_memory` tables during this phase. Run `CREATE INDEX CONCURRENTLY` outside transactions during a Phase 3+ maintenance window before enabling SQL rollup RPCs.

### Low Findings (Fixed / Optional)

9. **[LOW-01 — Fixed] Subtotal & Refund Fields on `commerce_orders`**
   - **Resolution:** Added nullable `subtotal_amount_cents` and non-negative `refunded_amount_cents DEFAULT 0` to `commerce_orders` so future Shopify order syncs do not require an immediate `ALTER TABLE`.

10. **[LOW-02 — Future Scalability] Partitioning `customer_events`**
    - High-volume tenants (`>10M` events) may eventually benefit from monthly range partitioning on `customer_events(occurred_at)` in a future milestone; current composite `(client_id, occurred_at DESC)` and `(client_id, customer_profile_id, occurred_at DESC)` indexes suffice for pilot and growth phases.

---

## 3. Tenant Security & Role Permission Matrix

| Table | `PUBLIC` / `anon` | `authenticated` (`staff`) | `authenticated` (`owner` / `admin`) | `service_role` |
| --- | --- | --- | --- | --- |
| `integration_credentials` | None | **None (Blocked)** | **None (Blocked)** | Full (Server/Worker Only) |
| `integration_connections` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full (OAuth/API Verified) |
| `integration_webhooks` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full |
| `integration_sync_jobs` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full |
| `customer_profiles` | None | `SELECT` (own `client_id`) | `SELECT` + column-scoped `UPDATE` (safe fields only) | Full |
| `customer_identities` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full |
| `customer_events` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full |
| `customer_segments` | None | `SELECT` (own `client_id`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | Full |
| `customer_segment_memberships` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full |
| `commerce_orders` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full |
| `automation_workflows` | None | `SELECT` (own `client_id`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | Full |
| `automation_runs` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full |
| `automation_step_logs` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full |
| `analytics_daily_rollups` | None | `SELECT` (own `client_id`) | `SELECT` (own `client_id`) | Full |

### Cross-Tenant Prevention Guarantees
- Every RLS `USING` and `WITH CHECK` clause evaluates `public.is_workspace_member(client_id)` or `public.is_workspace_admin(client_id)` against `public.business_users` where `user_id = auth.uid()`.
- Composite `(id, client_id)` and `(id, client_id, provider)` foreign keys enforce tenant parity at the database constraint level even for `service_role` writes.
- `prevent_retention_client_id_change()` rejects any `UPDATE` attempting to alter `client_id`.

---

## 4. Customer Identity Architecture & Proposed WhatsApp Backfill Strategy

*(Do NOT execute during Phase 2; run only against the existing ClientWeb Supabase project after `004` is applied and separately authorized.)*

### Design Guarantees
1. **Non-destructive:** `whatsapp_messages` and `customer_memory` remain the active source of truth for the live Cloudflare Worker (`fancy-scene-bd4d`).
2. **Idempotent & Tenant-Scoped:** Every backfill operation scopes strictly to one `client_id` at a time and relies on `ON CONFLICT DO NOTHING` / `ON CONFLICT (client_id, identity_type, normalized_value) DO NOTHING`.
3. **Deterministic Legacy Message Keying:** Because `whatsapp_messages.wa_message_id` can be `NULL` on older assistant replies, backfilling `customer_events` uses:
   ```text
   idempotency_key = COALESCE(
     'wa_msg:' || wa_message_id,
     'wa_legacy:' || md5(client_id || '|' || wa_id || '|' || role || '|' || created_at::text || '|' || COALESCE(content, ''))
   )
   ```

### Step-by-Step Backfill Sequence (Per Tenant, Batched)
1. **Seed `customer_profiles`:** Collect distinct `(client_id, wa_id)` pairs from `whatsapp_messages` UNION `customer_memory`. Normalize digits via `regexp_replace(wa_id, '\D', '', 'g')` when 7–15 digits (`whatsapp_wa_id` + `'+' || digits` for `primary_phone_e164`), falling back to trimmed `wa_id` if non-standard. Extract `display_name` / `communication_preference` / `preferences` from `customer_memory` without overwriting newer values.
2. **Seed `customer_identities`:** Insert deterministic `whatsapp_wa_id` (and `phone_e164` when valid digits) links with `provider = 'whatsapp'`, `verified = true`, `confidence = 'deterministic'`, `ON CONFLICT (client_id, identity_type, normalized_value) DO NOTHING`.
3. **Seed `customer_events`:** Batch-insert `whatsapp_messages` in chronological pages (`LIMIT 5000`) mapping `user` -> `message.inbound` and `assistant` -> `message.outbound`, joining `(client_id, 'whatsapp_wa_id', normalized_wa_id)` to `customer_identities.customer_profile_id`, with `ON CONFLICT (client_id, provider, idempotency_key) DO NOTHING`.
4. **Verify Parity:** Assert `COUNT(DISTINCT wa_id)` per `client_id` in `(whatsapp_messages UNION customer_memory)` equals active `customer_profiles` count for that `client_id`, and `COUNT(*)` of `whatsapp_messages` equals `customer_events` where `provider = 'whatsapp_cloud_api'`.

---

## 5. Integration & Automation Schema Readiness

- **Provider foundations:** Shopify has planned connection, sync, webhook and commerce schema primitives. Klaviyo additionally has campaign metadata and consent evidence; reporting still requires its reporting API. BiteSpeed API/auth/webhook/sync capabilities are unverified and must not be presented as supported. WhatsApp continues through the existing Worker, which this migration does not alter.
- **Commerce:** `commerce_products`, `commerce_product_variants`, `commerce_orders`, `commerce_order_items`, `commerce_refunds`, and `commerce_checkouts` retain tenant-scoped source snapshots and currency-specific amounts.
- **Retention Automation:** `automation_workflows`, immutable `automation_workflow_versions`, `automation_runs`, and `automation_step_logs` cover the declared event triggers, cooldown/frequency/quiet-hours metadata, scheduled-run fields, idempotency, version binding, and step audit. They do not implement a claim worker or dispatch.
- **Honest Phase 2 Status:** None of Shopify, Klaviyo, BiteSpeed, or automated campaign dispatch are connected or operational yet.

---

## 6. Existing ClientWeb Supabase Project Checklist

1. **Pre-Flight Backup:** Confirm a recoverable snapshot/point-in-time restore is available for the existing ClientWeb Supabase project.
2. **Verify Prerequisites:**
   - Confirm PostgreSQL version >= 15 (`SELECT version();`).
   - Confirm `public.clients(id)` is `text` and `public.business_users(user_id, client_id, role)` exists.
3. **Apply Migration:** Only after separate operator authorization, execute `docs/migrations/004_retention_platform_foundation.sql` in the existing ClientWeb Supabase project's SQL Editor inside its single `BEGIN ... COMMIT` transaction.
4. **Post-Migration Verification Queries:** Run the current SELECT-only `docs/migrations/004_pre_migration_audit.sql` inventory against the same project, then independently inspect table/RLS, policy, index, FK, function/ACL, trigger, table/column grant, and existing production baselines.
   - Run RLS isolation smoke tests against the existing project with:
     - User A (`owner` of Workspace A) vs User B (`owner` of Workspace B)
     - Staff user in Workspace A attempting `INSERT`/`UPDATE` on `automation_workflows` (must fail) and `UPDATE` on `customer_profiles.lifetime_value_cents` (must fail).
   - Confirm existing WhatsApp webhook ingestion, `customer_memory` updates, `/overview`, `/conversations`, `/customers`, `/knowledge-base`, and `/leads` work without regressions.

---

## 7. Rollback Plan

Because `004_retention_platform_foundation.sql` is 100% additive and does not modify any existing production tables or Cloudflare Worker code:

1. **If validation fails during migration on the existing ClientWeb project:** The `BEGIN; ... COMMIT;` transaction automatically rolls back cleanly with zero side effects.
2. **If rollback is required after commit:** Prepare a separate dependency-aware plan against the current migration that enumerates all 25 migration-owned tables and six functions, checks current dependents and retained data, and avoids broad `CASCADE`. Obtain explicit authorization before any rollback SQL. The migration is unexecuted; this document performs no rollback.
3. **If rollback is considered after backfill:** Never truncate a shared table. Use provenance manifests and remove only records created by the named batch after reviewing later dependencies. Preserve the existing WhatsApp tables and all production records.

---

## 8. Existing Project Readiness Verdict

**READY FOR OPERATOR REVIEW.** All Critical and High findings have been resolved in `docs/migrations/004_retention_platform_foundation.sql`. The sole target is the existing ClientWeb Supabase project. Do not create or use another Supabase project. Execution requires separate operator approval and the expanded verification in `PHASE_3_PRODUCTION_PREFLIGHT.md`; this document does not authorize execution.
