-- =============================================================================
-- ClientWeb Retention Platform: Phase 2 Hardened Foundation Schema & RLS
-- File: docs/migrations/004_retention_platform_foundation.sql
--
-- IMPORTANT — REVIEW ONLY / DO NOT EXECUTE AUTOMATICALLY IN PRODUCTION:
--   1. This migration is strictly ADDITIVE. It does NOT alter, rename, drop,
--      or restructure any existing production table (`clients`, `client_settings`,
--      `business_users`, `whatsapp_messages`, `customer_memory`,
--      `whatsapp_message_jobs`, `demo_leads`, `platform_admins`, `sales_*`).
--   2. Prerequisite schema verified from existing production tables:
--        - PostgreSQL 15+ (Supabase standard; uses column-scoped ON DELETE SET NULL)
--        - `public.clients(id text PRIMARY KEY)`
--        - `public.business_users(user_id uuid, client_id text, role text)`
--   3. Execute manually against the existing ClientWeb Supabase project only after review
--      and verification (see `docs/architecture/PHASE_2_DATABASE_SECURITY_REVIEW.md`).
--
-- Optional Future Performance Indexes (Run OUTSIDE a transaction block in Phase 3+
-- via `CREATE INDEX CONCURRENTLY` to avoid write locks on active tables):
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_whatsapp_messages_client_created
--     ON public.whatsapp_messages (client_id, created_at DESC);
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_customer_memory_client_updated
--     ON public.customer_memory (client_id, updated_at DESC);
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Tenant Membership, Immutability & Updated-At Helper Functions
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_workspace_member(p_client_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL
    AND p_client_id IS NOT NULL
    AND btrim(p_client_id) <> ''
    AND EXISTS (
      SELECT 1
      FROM public.business_users bu
      WHERE bu.client_id = p_client_id
        AND bu.user_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.is_workspace_admin(p_client_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL
    AND p_client_id IS NOT NULL
    AND btrim(p_client_id) <> ''
    AND EXISTS (
      SELECT 1
      FROM public.business_users bu
      WHERE bu.client_id = p_client_id
        AND bu.user_id = auth.uid()
        AND lower(btrim(bu.role)) IN ('owner', 'admin')
    );
$$;

REVOKE ALL ON FUNCTION public.is_workspace_member(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_workspace_admin(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_workspace_admin(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_retention_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_retention_client_id_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.client_id IS DISTINCT FROM OLD.client_id THEN
    RAISE EXCEPTION 'client_id cannot be reassigned across workspaces'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_retention_updated_at() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_retention_updated_at() TO service_role;

REVOKE ALL ON FUNCTION public.prevent_retention_client_id_change() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_retention_client_id_change() TO service_role;

-- =============================================================================
-- 1. INTEGRATION CENTRE TABLES
-- =============================================================================

-- 1a. Workspace integration connections (non-secret metadata only; never store tokens in `config`)
CREATE TABLE IF NOT EXISTS public.integration_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  provider text NOT NULL
    CHECK (provider IN ('shopify', 'klaviyo', 'whatsapp_cloud_api', 'bitespeed', 'custom_webhook')),
  display_name text NOT NULL CHECK (btrim(display_name) <> ''),
  external_account_id text
    CHECK (external_account_id IS NULL OR (btrim(external_account_id) <> '' AND length(external_account_id) <= 255)),
  status text NOT NULL DEFAULT 'disconnected'
    CHECK (status IN ('disconnected', 'pending_auth', 'connected', 'syncing', 'degraded', 'error', 'revoked')),
  health_status text NOT NULL DEFAULT 'not_configured'
    CHECK (health_status IN ('healthy', 'degraded', 'failing', 'not_configured')),
  scopes text[] NOT NULL DEFAULT '{}',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_sync_at timestamptz,
  last_webhook_at timestamptz,
  last_error_code text,
  last_error_summary text,
  consecutive_failures integer NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  UNIQUE (id, client_id, provider)
);

-- Collision-free uniqueness whether external_account_id is NULL or assigned
CREATE UNIQUE INDEX IF NOT EXISTS idx_integration_connections_client_provider_unassigned
  ON public.integration_connections (client_id, provider)
  WHERE external_account_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_integration_connections_client_provider_account
  ON public.integration_connections (client_id, provider, external_account_id)
  WHERE external_account_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_integration_connections_client_status
  ON public.integration_connections (client_id, status, updated_at DESC);

-- 1b. Encrypted credentials vault (ZERO browser / authenticated access; service_role ONLY)
CREATE TABLE IF NOT EXISTS public.integration_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL,
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  credential_type text NOT NULL
    CHECK (credential_type IN ('oauth_token', 'api_key', 'webhook_secret', 'system_token')),
  encryption_algorithm text NOT NULL DEFAULT 'aes-256-gcm'
    CHECK (encryption_algorithm = 'aes-256-gcm'),
  key_version integer NOT NULL DEFAULT 1 CHECK (key_version >= 1),
  iv text NOT NULL CHECK (btrim(iv) <> ''),
  auth_tag text NOT NULL CHECK (btrim(auth_tag) <> ''),
  ciphertext text NOT NULL CHECK (btrim(ciphertext) <> ''),
  fingerprint_last4 text,
  token_expires_at timestamptz,
  rotated_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (connection_id, client_id)
    REFERENCES public.integration_connections(id, client_id)
    ON DELETE CASCADE,
  UNIQUE (connection_id, credential_type)
);

CREATE INDEX IF NOT EXISTS idx_integration_credentials_client_conn
  ON public.integration_credentials (client_id, connection_id);

-- 1c. Registered provider webhook subscriptions
CREATE TABLE IF NOT EXISTS public.integration_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL,
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  provider text NOT NULL
    CHECK (provider IN ('shopify', 'klaviyo', 'whatsapp_cloud_api', 'bitespeed', 'custom_webhook')),
  topic text NOT NULL CHECK (btrim(topic) <> ''),
  external_webhook_id text,
  callback_url text NOT NULL CHECK (btrim(callback_url) <> ''),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'failed', 'disabled')),
  last_delivery_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (connection_id, client_id, provider)
    REFERENCES public.integration_connections(id, client_id, provider)
    ON DELETE CASCADE,
  UNIQUE (connection_id, topic)
);

CREATE INDEX IF NOT EXISTS idx_integration_webhooks_client_status
  ON public.integration_webhooks (client_id, status);

-- 1d. Integration synchronisation job ledger & cursors
CREATE TABLE IF NOT EXISTS public.integration_sync_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL,
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  job_kind text NOT NULL
    CHECK (job_kind IN ('initial_backfill', 'incremental_delta', 'webhook_replay', 'health_probe')),
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'succeeded', 'partial', 'failed', 'dead_letter', 'cancelled')),
  idempotency_key text NOT NULL CHECK (btrim(idempotency_key) <> ''),
  cursor_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  records_processed integer NOT NULL DEFAULT 0 CHECK (records_processed >= 0),
  records_failed integer NOT NULL DEFAULT 0 CHECK (records_failed >= 0),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
  next_retry_at timestamptz,
  lease_owner text CHECK (lease_owner IS NULL OR btrim(lease_owner) <> ''),
  lease_token uuid,
  lease_expires_at timestamptz,
  heartbeat_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  error_code text,
  error_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (attempt_count <= max_attempts),
  CHECK (
    (status = 'running' AND lease_owner IS NOT NULL AND lease_token IS NOT NULL AND lease_expires_at IS NOT NULL)
    OR (status <> 'running' AND lease_owner IS NULL AND lease_token IS NULL AND lease_expires_at IS NULL)
  ),
  UNIQUE (client_id, connection_id, job_kind, idempotency_key),
  FOREIGN KEY (connection_id, client_id)
    REFERENCES public.integration_connections(id, client_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_integration_sync_jobs_client_created
  ON public.integration_sync_jobs (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_integration_sync_jobs_status_retry
  ON public.integration_sync_jobs (status, next_retry_at)
  WHERE status IN ('queued', 'failed');

CREATE INDEX IF NOT EXISTS idx_integration_sync_jobs_claim
  ON public.integration_sync_jobs (status, next_retry_at, lease_expires_at, created_at, id)
  WHERE status IN ('queued', 'failed', 'running');

-- 1e. Provider campaign metadata snapshots. Provider APIs remain unimplemented.
CREATE TABLE IF NOT EXISTS public.marketing_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  connection_id uuid NOT NULL,
  provider text NOT NULL CHECK (provider IN ('klaviyo', 'bitespeed')),
  external_campaign_id text NOT NULL CHECK (btrim(external_campaign_id) <> ''),
  campaign_kind text NOT NULL CHECK (campaign_kind IN ('campaign', 'flow', 'journey')),
  channel text NOT NULL CHECK (btrim(channel) <> ''),
  name text NOT NULL CHECK (btrim(name) <> ''),
  status text NOT NULL CHECK (btrim(status) <> ''),
  started_at timestamptz,
  ended_at timestamptz,
  provider_updated_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  UNIQUE (client_id, provider, external_campaign_id),
  FOREIGN KEY (connection_id, client_id, provider)
    REFERENCES public.integration_connections(id, client_id, provider)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_client_updated
  ON public.marketing_campaigns (client_id, provider, provider_updated_at DESC);

-- =============================================================================
-- 2. CUSTOMER INTELLIGENCE TABLES
-- =============================================================================

-- 2a. Unified multi-channel customer profile
CREATE TABLE IF NOT EXISTS public.customer_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  display_name text,
  first_name text,
  last_name text,
  primary_phone_e164 text
    CHECK (primary_phone_e164 IS NULL OR (btrim(primary_phone_e164) <> '' AND length(primary_phone_e164) <= 32)),
  whatsapp_wa_id text
    CHECK (whatsapp_wa_id IS NULL OR (btrim(whatsapp_wa_id) <> '' AND length(whatsapp_wa_id) <= 64)),
  primary_email text
    CHECK (primary_email IS NULL OR (btrim(primary_email) <> '' AND length(primary_email) <= 320)),
  locale text,
  timezone text,
  communication_preference text
    CHECK (communication_preference IS NULL OR communication_preference IN ('concise', 'detailed', 'standard')),
  preferences jsonb NOT NULL DEFAULT '[]'::jsonb,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  total_interactions integer NOT NULL DEFAULT 0 CHECK (total_interactions >= 0),
  total_orders integer NOT NULL DEFAULT 0 CHECK (total_orders >= 0),
  lifetime_value_cents bigint NOT NULL DEFAULT 0 CHECK (lifetime_value_cents >= 0),
  currency text CHECK (currency IS NULL OR btrim(currency) <> ''),
  merged_into_profile_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (merged_into_profile_id IS NULL OR merged_into_profile_id <> id),
  UNIQUE (id, client_id),
  FOREIGN KEY (merged_into_profile_id, client_id)
    REFERENCES public.customer_profiles(id, client_id)
    ON DELETE SET NULL (merged_into_profile_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_profiles_active_wa_id
  ON public.customer_profiles (client_id, whatsapp_wa_id)
  WHERE whatsapp_wa_id IS NOT NULL AND merged_into_profile_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_profiles_active_email
  ON public.customer_profiles (client_id, lower(primary_email))
  WHERE primary_email IS NOT NULL AND merged_into_profile_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_profiles_active_phone
  ON public.customer_profiles (client_id, primary_phone_e164)
  WHERE primary_phone_e164 IS NOT NULL AND merged_into_profile_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_customer_profiles_client_last_seen
  ON public.customer_profiles (client_id, last_seen_at DESC)
  WHERE merged_into_profile_id IS NULL;

-- 2b. Channel & provider identity links (strict deduplication per tenant)
CREATE TABLE IF NOT EXISTS public.customer_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  customer_profile_id uuid NOT NULL,
  identity_type text NOT NULL
    CHECK (identity_type IN (
      'whatsapp_wa_id',
      'phone_e164',
      'email',
      'shopify_customer_id',
      'klaviyo_profile_id',
      'bitespeed_contact_id',
      'external_id'
    )),
  normalized_value text NOT NULL
    CHECK (btrim(normalized_value) <> '' AND length(normalized_value) <= 320),
  raw_value text,
  provider text NOT NULL CHECK (btrim(provider) <> ''),
  verified boolean NOT NULL DEFAULT false,
  confidence text NOT NULL DEFAULT 'deterministic'
    CHECK (confidence IN ('deterministic', 'inferred')),
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (customer_profile_id, client_id)
    REFERENCES public.customer_profiles(id, client_id)
    ON DELETE CASCADE,
  UNIQUE (client_id, identity_type, normalized_value)
);

CREATE INDEX IF NOT EXISTS idx_customer_identities_profile
  ON public.customer_identities (client_id, customer_profile_id);

-- 2c. Normalized multi-channel customer events (idempotent event ledger)
CREATE TABLE IF NOT EXISTS public.customer_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  customer_profile_id uuid,
  connection_id uuid,
  provider text NOT NULL CHECK (btrim(provider) <> ''),
  channel text NOT NULL CHECK (btrim(channel) <> ''),
  event_type text NOT NULL CHECK (btrim(event_type) <> ''),
  external_event_id text,
  idempotency_key text NOT NULL CHECK (btrim(idempotency_key) <> ''),
  occurred_at timestamptz NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  UNIQUE (client_id, provider, idempotency_key),
  FOREIGN KEY (customer_profile_id, client_id)
    REFERENCES public.customer_profiles(id, client_id)
    ON DELETE SET NULL (customer_profile_id),
  FOREIGN KEY (connection_id, client_id)
    REFERENCES public.integration_connections(id, client_id)
    ON DELETE SET NULL (connection_id)
);

CREATE INDEX IF NOT EXISTS idx_customer_events_client_occurred
  ON public.customer_events (client_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_events_profile_occurred
  ON public.customer_events (client_id, customer_profile_id, occurred_at DESC)
  WHERE customer_profile_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_customer_events_type_occurred
  ON public.customer_events (client_id, event_type, occurred_at DESC);

-- Individual webhook receipts are distinct from integration_webhooks subscriptions.
-- Only encrypted payload envelopes are stored; service_role owns verification/processing.
CREATE TABLE IF NOT EXISTS public.integration_webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  connection_id uuid NOT NULL,
  provider text NOT NULL
    CHECK (provider IN ('shopify', 'klaviyo', 'whatsapp_cloud_api', 'bitespeed', 'custom_webhook')),
  provider_delivery_id text CHECK (provider_delivery_id IS NULL OR btrim(provider_delivery_id) <> ''),
  delivery_key text NOT NULL CHECK (btrim(delivery_key) <> ''),
  topic text NOT NULL CHECK (btrim(topic) <> ''),
  verification_status text NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'rejected', 'error')),
  processing_status text NOT NULL DEFAULT 'received'
    CHECK (processing_status IN ('received', 'queued', 'processing', 'retry', 'processed', 'dead_letter', 'rejected')),
  receipt_metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(receipt_metadata) = 'object'),
  payload_sha256 char(64) NOT NULL CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),
  payload_key_version integer,
  payload_iv text,
  payload_auth_tag text,
  payload_ciphertext text,
  payload_expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  payload_purged_at timestamptz,
  normalized_event_id uuid,
  received_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  processing_started_at timestamptz,
  processed_at timestamptz,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts integer NOT NULL DEFAULT 8 CHECK (max_attempts >= 1),
  next_retry_at timestamptz,
  lease_owner text CHECK (lease_owner IS NULL OR btrim(lease_owner) <> ''),
  lease_token uuid,
  lease_expires_at timestamptz,
  last_error_code text,
  last_error_summary text,
  dead_lettered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (attempt_count <= max_attempts),
  CHECK (payload_expires_at <= received_at + interval '7 days'),
  CHECK ((processing_status = 'dead_letter') = (dead_lettered_at IS NOT NULL)),
  CHECK ((processing_status = 'processed') = (processed_at IS NOT NULL)),
  CHECK ((processing_status = 'rejected') = (verification_status = 'rejected')),
  CHECK (
    (payload_key_version IS NULL AND payload_iv IS NULL AND payload_auth_tag IS NULL AND payload_ciphertext IS NULL)
    OR (payload_key_version >= 1 AND payload_iv IS NOT NULL AND payload_auth_tag IS NOT NULL AND payload_ciphertext IS NOT NULL)
  ),
  CHECK (payload_ciphertext IS NULL OR verification_status = 'verified'),
  CHECK ((verification_status = 'verified' AND verified_at IS NOT NULL) OR verification_status <> 'verified'),
  CHECK (
    (processing_status = 'processing' AND lease_owner IS NOT NULL AND lease_token IS NOT NULL AND lease_expires_at IS NOT NULL)
    OR (processing_status <> 'processing' AND lease_owner IS NULL AND lease_token IS NULL AND lease_expires_at IS NULL)
  ),
  UNIQUE (id, client_id),
  UNIQUE (client_id, connection_id, provider, delivery_key),
  UNIQUE (client_id, connection_id, provider, provider_delivery_id),
  FOREIGN KEY (connection_id, client_id, provider)
    REFERENCES public.integration_connections(id, client_id, provider)
    ON DELETE CASCADE,
  FOREIGN KEY (normalized_event_id, client_id)
    REFERENCES public.customer_events(id, client_id)
    ON DELETE SET NULL (normalized_event_id)
);

CREATE INDEX IF NOT EXISTS idx_integration_webhook_deliveries_client_received
  ON public.integration_webhook_deliveries (client_id, received_at DESC);

CREATE INDEX IF NOT EXISTS idx_integration_webhook_deliveries_claim
  ON public.integration_webhook_deliveries (processing_status, next_retry_at, lease_expires_at, received_at, id)
  WHERE processing_status IN ('received', 'queued', 'retry', 'processing');

CREATE INDEX IF NOT EXISTS idx_integration_webhook_deliveries_payload_expiry
  ON public.integration_webhook_deliveries (payload_expires_at, id)
  WHERE payload_ciphertext IS NOT NULL;

-- Scrub expired encrypted bodies while retaining non-sensitive delivery audit metadata.
CREATE OR REPLACE FUNCTION public.purge_expired_integration_webhook_payloads(p_limit integer DEFAULT 500)
RETURNS integer
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  purged_count integer;
BEGIN
  IF p_limit < 1 OR p_limit > 10000 THEN
    RAISE EXCEPTION 'p_limit must be between 1 and 10000' USING ERRCODE = '22023';
  END IF;

  WITH expired AS (
    SELECT id
    FROM public.integration_webhook_deliveries
    WHERE payload_ciphertext IS NOT NULL
      AND payload_expires_at <= now()
    ORDER BY payload_expires_at, id
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.integration_webhook_deliveries AS d
  SET payload_key_version = NULL,
      payload_iv = NULL,
      payload_auth_tag = NULL,
      payload_ciphertext = NULL,
      payload_purged_at = now(),
      updated_at = now()
  FROM expired
  WHERE d.id = expired.id;

  GET DIAGNOSTICS purged_count = ROW_COUNT;
  RETURN purged_count;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_integration_webhook_payloads(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_integration_webhook_payloads(integer) TO service_role;

-- 2d. Append-only consent evidence. Unknown/missing consent is never treated as consent.
-- Authenticated browser roles cannot read or write this table; compliance checks run server-side.
CREATE TABLE IF NOT EXISTS public.customer_consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  customer_profile_id uuid NOT NULL,
  source_event_id uuid,
  provider text NOT NULL CHECK (provider IN (
    'shopify', 'klaviyo', 'bitespeed', 'whatsapp_cloud_api', 'manual'
  )),
  channel text NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp')),
  purpose text NOT NULL CHECK (purpose IN ('marketing', 'service')),
  status text NOT NULL CHECK (status IN ('granted', 'revoked')),
  capture_method text NOT NULL CHECK (btrim(capture_method) <> ''),
  policy_version text,
  source_event_id_external text,
  consented_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (customer_profile_id, client_id)
    REFERENCES public.customer_profiles(id, client_id)
    ON DELETE CASCADE,
  FOREIGN KEY (source_event_id, client_id)
    REFERENCES public.customer_events(id, client_id)
    ON DELETE SET NULL (source_event_id),
  UNIQUE (client_id, provider, source_event_id_external),
  UNIQUE (id, client_id, customer_profile_id, channel, purpose, status)
);

CREATE INDEX IF NOT EXISTS idx_customer_consent_records_profile_channel
  ON public.customer_consent_records
    (client_id, customer_profile_id, channel, purpose, consented_at DESC);

-- 2d. Customer segments & memberships
CREATE TABLE IF NOT EXISTS public.customer_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9_-]{1,63}$'),
  name text NOT NULL CHECK (btrim(name) <> ''),
  description text,
  definition_type text NOT NULL
    CHECK (definition_type IN ('rule_based', 'manual', 'provider_synced')),
  rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  UNIQUE (client_id, slug)
);

CREATE TABLE IF NOT EXISTS public.customer_segment_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  segment_id uuid NOT NULL,
  customer_profile_id uuid NOT NULL,
  matched_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (segment_id, client_id)
    REFERENCES public.customer_segments(id, client_id)
    ON DELETE CASCADE,
  FOREIGN KEY (customer_profile_id, client_id)
    REFERENCES public.customer_profiles(id, client_id)
    ON DELETE CASCADE,
  UNIQUE (client_id, segment_id, customer_profile_id)
);

CREATE INDEX IF NOT EXISTS idx_customer_segment_memberships_segment
  ON public.customer_segment_memberships (client_id, segment_id, matched_at DESC);

-- 2e. Verified commerce orders (populated only by commerce integrations)
CREATE TABLE IF NOT EXISTS public.commerce_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  customer_profile_id uuid,
  connection_id uuid NOT NULL,
  provider text NOT NULL
    CHECK (provider IN ('shopify', 'klaviyo', 'whatsapp_cloud_api', 'bitespeed', 'custom_webhook')),
  external_order_id text NOT NULL CHECK (btrim(external_order_id) <> ''),
  order_number text,
  financial_status text,
  fulfillment_status text,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  subtotal_amount_cents bigint CHECK (subtotal_amount_cents IS NULL OR subtotal_amount_cents >= 0),
  total_amount_cents bigint NOT NULL CHECK (total_amount_cents >= 0),
  refunded_amount_cents bigint NOT NULL DEFAULT 0 CHECK (refunded_amount_cents >= 0),
  cancelled_at timestamptz,
  cancellation_reason text,
  closed_at timestamptz,
  placed_at timestamptz NOT NULL,
  line_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (customer_profile_id, client_id)
    REFERENCES public.customer_profiles(id, client_id)
    ON DELETE SET NULL (customer_profile_id),
  FOREIGN KEY (connection_id, client_id, provider)
    REFERENCES public.integration_connections(id, client_id, provider)
    ON DELETE CASCADE,
  UNIQUE (client_id, provider, external_order_id),
  UNIQUE (id, client_id),
  UNIQUE (id, client_id, currency),
  UNIQUE (id, client_id, provider),
  UNIQUE (id, client_id, provider, currency)
);

CREATE INDEX IF NOT EXISTS idx_commerce_orders_client_placed
  ON public.commerce_orders (client_id, placed_at DESC);

CREATE INDEX IF NOT EXISTS idx_commerce_orders_profile_placed
  ON public.commerce_orders (client_id, customer_profile_id, placed_at DESC)
  WHERE customer_profile_id IS NOT NULL;

-- 2f. Product catalogue and variant snapshots, tenant-scoped to the source connection.
CREATE TABLE IF NOT EXISTS public.commerce_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  connection_id uuid NOT NULL,
  provider text NOT NULL CHECK (provider IN ('shopify', 'bitespeed')),
  external_product_id text NOT NULL CHECK (btrim(external_product_id) <> ''),
  title text NOT NULL CHECK (btrim(title) <> ''),
  handle text,
  vendor text,
  product_type text,
  category text,
  status text NOT NULL CHECK (btrim(status) <> ''),
  product_url text,
  provider_updated_at timestamptz,
  source_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  UNIQUE (client_id, provider, external_product_id),
  FOREIGN KEY (connection_id, client_id, provider)
    REFERENCES public.integration_connections(id, client_id, provider)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_commerce_products_client_updated
  ON public.commerce_products (client_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.commerce_product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  product_id uuid NOT NULL,
  external_variant_id text NOT NULL CHECK (btrim(external_variant_id) <> ''),
  sku text,
  title text,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  price_minor bigint CHECK (price_minor IS NULL OR price_minor >= 0),
  currency char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  available boolean,
  provider_updated_at timestamptz,
  source_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (product_id, client_id)
    REFERENCES public.commerce_products(id, client_id)
    ON DELETE CASCADE,
  UNIQUE (product_id, external_variant_id),
  UNIQUE (id, client_id)
);

CREATE INDEX IF NOT EXISTS idx_commerce_product_variants_product
  ON public.commerce_product_variants (client_id, product_id);

-- Canonical order-item rows preserve product/category and price snapshots at purchase time.
CREATE TABLE IF NOT EXISTS public.commerce_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  order_id uuid NOT NULL,
  product_id uuid,
  external_line_item_id text NOT NULL CHECK (btrim(external_line_item_id) <> ''),
  sku text,
  title text NOT NULL CHECK (btrim(title) <> ''),
  product_category text,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_minor bigint NOT NULL CHECK (unit_price_minor >= 0),
  total_price_minor bigint NOT NULL CHECK (total_price_minor >= 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  source_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (order_id, client_id, currency)
    REFERENCES public.commerce_orders(id, client_id, currency)
    ON DELETE CASCADE,
  FOREIGN KEY (product_id, client_id)
    REFERENCES public.commerce_products(id, client_id)
    ON DELETE SET NULL (product_id),
  UNIQUE (client_id, order_id, external_line_item_id)
);

CREATE INDEX IF NOT EXISTS idx_commerce_order_items_order
  ON public.commerce_order_items (client_id, order_id);

CREATE INDEX IF NOT EXISTS idx_commerce_order_items_product
  ON public.commerce_order_items (client_id, product_id)
  WHERE product_id IS NOT NULL;

-- Refund ledger supports partial refunds without overwriting order history.
CREATE TABLE IF NOT EXISTS public.commerce_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  order_id uuid NOT NULL,
  provider text NOT NULL CHECK (provider IN ('shopify', 'bitespeed')),
  external_refund_id text NOT NULL CHECK (btrim(external_refund_id) <> ''),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  reason text,
  refunded_at timestamptz NOT NULL,
  source_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (order_id, client_id, provider, currency)
    REFERENCES public.commerce_orders(id, client_id, provider, currency)
    ON DELETE CASCADE,
  UNIQUE (client_id, provider, external_refund_id)
);

CREATE INDEX IF NOT EXISTS idx_commerce_refunds_order_created
  ON public.commerce_refunds (client_id, order_id, refunded_at DESC);

-- Checkout snapshots are not assumed abandoned on creation; a policy/worker marks
-- abandonment after the provider-defined eligibility window and confirms non-conversion.
CREATE TABLE IF NOT EXISTS public.commerce_checkouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  connection_id uuid NOT NULL,
  customer_profile_id uuid,
  recovered_order_id uuid,
  provider text NOT NULL CHECK (provider IN ('shopify', 'bitespeed')),
  external_checkout_id text NOT NULL CHECK (btrim(external_checkout_id) <> ''),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'abandoned', 'recovered', 'completed', 'cancelled', 'expired')),
  recovery_url text,
  currency char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  subtotal_minor bigint CHECK (subtotal_minor IS NULL OR subtotal_minor >= 0),
  total_minor bigint CHECK (total_minor IS NULL OR total_minor >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  abandoned_at timestamptz,
  recovered_at timestamptz,
  provider_updated_at timestamptz,
  source_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  FOREIGN KEY (connection_id, client_id, provider)
    REFERENCES public.integration_connections(id, client_id, provider)
    ON DELETE CASCADE,
  FOREIGN KEY (customer_profile_id, client_id)
    REFERENCES public.customer_profiles(id, client_id)
    ON DELETE SET NULL (customer_profile_id),
  FOREIGN KEY (recovered_order_id, client_id, provider)
    REFERENCES public.commerce_orders(id, client_id, provider)
    ON DELETE SET NULL (recovered_order_id),
  UNIQUE (client_id, provider, external_checkout_id)
);

CREATE INDEX IF NOT EXISTS idx_commerce_checkouts_client_status
  ON public.commerce_checkouts (client_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_commerce_checkouts_customer_created
  ON public.commerce_checkouts (client_id, customer_profile_id, created_at DESC)
  WHERE customer_profile_id IS NOT NULL;

-- Explicit attribution rows prevent campaign revenue from being mixed across models/currencies.
CREATE TABLE IF NOT EXISTS public.marketing_attributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  order_id uuid NOT NULL,
  touch_event_id uuid NOT NULL,
  campaign_id uuid,
  attribution_model text NOT NULL CHECK (btrim(attribution_model) <> ''),
  attributed_amount_minor bigint NOT NULL CHECK (attributed_amount_minor >= 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  attributed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (order_id, client_id, currency)
    REFERENCES public.commerce_orders(id, client_id, currency)
    ON DELETE CASCADE,
  FOREIGN KEY (touch_event_id, client_id)
    REFERENCES public.customer_events(id, client_id)
    ON DELETE CASCADE,
  FOREIGN KEY (campaign_id, client_id)
    REFERENCES public.marketing_campaigns(id, client_id)
    ON DELETE SET NULL (campaign_id),
  UNIQUE (client_id, order_id, touch_event_id, attribution_model)
);

CREATE INDEX IF NOT EXISTS idx_marketing_attributions_order
  ON public.marketing_attributions (client_id, order_id, attribution_model);

CREATE INDEX IF NOT EXISTS idx_marketing_attributions_campaign
  ON public.marketing_attributions (client_id, campaign_id, attributed_at DESC)
  WHERE campaign_id IS NOT NULL;

-- =============================================================================
-- 3. RETENTION AUTOMATION CENTRE TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.automation_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (btrim(name) <> ''),
  description text,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'validating', 'pending_approval', 'active', 'paused', 'completed', 'failed', 'archived')),
  trigger_type text NOT NULL
    CHECK (trigger_type IN (
      'message_received',
      'customer_created',
      'segment_entered',
      'segment_exited',
      'first_purchase',
      'repeat_purchase',
      'order_created',
      'order_fulfilled',
      'order_cancelled',
      'refund_completed',
      'checkout_abandoned',
      'inactivity_elapsed',
      'customer_lifecycle_changed',
      'external_event',
      'manual'
    )),
  trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  condition_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  action_steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  cooldown_hours integer NOT NULL DEFAULT 24 CHECK (cooldown_hours >= 0),
  current_version_number integer NOT NULL DEFAULT 1 CHECK (current_version_number >= 1),
  frequency_cap jsonb NOT NULL DEFAULT '{}'::jsonb,
  quiet_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  requires_manual_approval boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id)
);

CREATE INDEX IF NOT EXISTS idx_automation_workflows_client_status
  ON public.automation_workflows (client_id, status, updated_at DESC);

-- Immutable workflow definitions allow queued runs to execute the reviewed version.
CREATE TABLE IF NOT EXISTS public.automation_workflow_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  workflow_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number >= 1),
  definition_snapshot jsonb NOT NULL,
  validation_status text NOT NULL DEFAULT 'draft'
    CHECK (validation_status IN ('draft', 'valid', 'invalid')),
  approval_status text NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  created_by uuid,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (approval_status = 'approved' AND validation_status = 'valid' AND approved_by IS NOT NULL AND approved_at IS NOT NULL)
    OR (approval_status <> 'approved' AND approved_by IS NULL AND approved_at IS NULL)
  ),
  FOREIGN KEY (workflow_id, client_id)
    REFERENCES public.automation_workflows(id, client_id)
    ON DELETE CASCADE,
  UNIQUE (workflow_id, client_id, version_number),
  UNIQUE (id, client_id),
  UNIQUE (id, client_id, approval_status)
);

-- Draft definitions may be edited by trusted server workflows. Once validated, the
-- snapshot is frozen; approval publishes it permanently. Rejected versions are terminal.
CREATE OR REPLACE FUNCTION public.protect_published_automation_workflow_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.approval_status = 'approved' THEN
      RAISE EXCEPTION 'approved workflow versions cannot be deleted; archive the workflow instead'
        USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.approval_status IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'terminal workflow versions cannot be modified; create a new version'
      USING ERRCODE = '55000';
  END IF;

  IF ROW(NEW.workflow_id, NEW.client_id, NEW.version_number, NEW.created_by, NEW.created_at)
     IS DISTINCT FROM ROW(OLD.workflow_id, OLD.client_id, OLD.version_number, OLD.created_by, OLD.created_at) THEN
    RAISE EXCEPTION 'workflow version identity is immutable; create a new version'
      USING ERRCODE = '55000';
  END IF;

  IF OLD.validation_status = 'valid'
     AND NEW.definition_snapshot IS DISTINCT FROM OLD.definition_snapshot THEN
    RAISE EXCEPTION 'validated workflow snapshots are immutable; create a new version'
      USING ERRCODE = '55000';
  END IF;

  IF NEW.approval_status = 'approved'
     AND (OLD.approval_status <> 'pending' OR OLD.validation_status <> 'valid'
       OR NEW.validation_status <> 'valid' OR NEW.approved_by IS NULL OR NEW.approved_at IS NULL) THEN
    RAISE EXCEPTION 'only a valid pending version with approver and timestamp may be approved'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_published_automation_workflow_version() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.protect_published_automation_workflow_version() TO service_role;

DROP TRIGGER IF EXISTS trg_automation_workflow_versions_protect_published ON public.automation_workflow_versions;
CREATE TRIGGER trg_automation_workflow_versions_protect_published
  BEFORE UPDATE OR DELETE ON public.automation_workflow_versions
  FOR EACH ROW EXECUTE FUNCTION public.protect_published_automation_workflow_version();

CREATE INDEX IF NOT EXISTS idx_automation_workflow_versions_workflow
  ON public.automation_workflow_versions (client_id, workflow_id, version_number DESC);

CREATE TABLE IF NOT EXISTS public.automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  workflow_id uuid NOT NULL,
  workflow_version_number integer NOT NULL DEFAULT 1 CHECK (workflow_version_number >= 1),
  workflow_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  customer_profile_id uuid,
  trigger_event_id uuid,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'completed', 'skipped', 'failed', 'cancelled')),
  idempotency_key text NOT NULL CHECK (btrim(idempotency_key) <> ''),
  skip_reason text,
  error_summary text,
  started_at timestamptz,
  completed_at timestamptz,
  next_action_at timestamptz,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
  lease_expires_at timestamptz,
  cancel_requested_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  UNIQUE (client_id, workflow_id, idempotency_key),
  FOREIGN KEY (workflow_id, client_id)
    REFERENCES public.automation_workflows(id, client_id)
    ON DELETE CASCADE,
  FOREIGN KEY (workflow_id, client_id, workflow_version_number)
    REFERENCES public.automation_workflow_versions(workflow_id, client_id, version_number),
  FOREIGN KEY (customer_profile_id, client_id)
    REFERENCES public.customer_profiles(id, client_id)
    ON DELETE SET NULL (customer_profile_id),
  FOREIGN KEY (trigger_event_id, client_id)
    REFERENCES public.customer_events(id, client_id)
    ON DELETE SET NULL (trigger_event_id)
);

CREATE INDEX IF NOT EXISTS idx_automation_runs_client_created
  ON public.automation_runs (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_automation_runs_workflow_status
  ON public.automation_runs (client_id, workflow_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_automation_runs_due
  ON public.automation_runs (next_action_at, created_at)
  WHERE status IN ('queued', 'running') AND next_action_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.automation_step_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  run_id uuid NOT NULL,
  step_index integer NOT NULL CHECK (step_index >= 0),
  attempt_number integer NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
  step_type text NOT NULL CHECK (btrim(step_type) <> ''),
  status text NOT NULL
    CHECK (status IN ('pending', 'executed', 'skipped', 'failed')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  executed_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (run_id, client_id)
    REFERENCES public.automation_runs(id, client_id)
    ON DELETE CASCADE,
  UNIQUE (run_id, step_index, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_automation_step_logs_run
  ON public.automation_step_logs (client_id, run_id, step_index ASC);

-- Durable per-step outbound dispatch ledger. A run-level idempotency key does
-- not by itself prevent a retrying worker from issuing a duplicate provider send.
-- Every row is server-created only after the full dispatch gate has passed.
CREATE TABLE IF NOT EXISTS public.automation_dispatch_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  run_id uuid NOT NULL,
  workflow_version_id uuid NOT NULL,
  workflow_version_approval_status text NOT NULL DEFAULT 'approved'
    CHECK (workflow_version_approval_status = 'approved'),
  step_index integer NOT NULL CHECK (step_index >= 0),
  customer_profile_id uuid NOT NULL,
  consent_record_id uuid NOT NULL,
  consent_status text NOT NULL DEFAULT 'granted' CHECK (consent_status = 'granted'),
  consent_purpose text NOT NULL CHECK (consent_purpose IN ('marketing', 'service')),
  connection_id uuid,
  provider text NOT NULL CHECK (provider IN ('whatsapp_cloud_api', 'klaviyo', 'bitespeed')),
  channel text NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp')),
  purpose text NOT NULL CHECK (purpose IN ('marketing', 'transactional')),
  idempotency_key text NOT NULL CHECK (btrim(idempotency_key) <> ''),
  provider_idempotency_key text,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'sending', 'sent', 'retryable', 'indeterminate', 'failed', 'cancelled')),
  provider_status text NOT NULL,
  provider_health_status text NOT NULL,
  manual_approval_required boolean NOT NULL DEFAULT true,
  manual_approved_by uuid,
  manual_approved_at timestamptz,
  consent_checked_at timestamptz NOT NULL,
  channel_permission_checked_at timestamptz NOT NULL,
  suppression_checked_at timestamptz NOT NULL,
  quiet_hours_checked_at timestamptz NOT NULL,
  frequency_cap_checked_at timestamptz NOT NULL,
  frequency_count_at_check integer NOT NULL CHECK (frequency_count_at_check >= 0),
  frequency_limit integer NOT NULL CHECK (frequency_limit >= 1),
  frequency_window_seconds integer NOT NULL CHECK (frequency_window_seconds >= 1),
  provider_capability_status text NOT NULL
    CHECK (provider_capability_status IN ('verified', 'conditional')),
  provider_capability_checked_at timestamptz NOT NULL,
  conditional_eligibility_verified_at timestamptz,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
  next_retry_at timestamptz,
  lease_owner text CHECK (lease_owner IS NULL OR btrim(lease_owner) <> ''),
  lease_token uuid,
  lease_expires_at timestamptz,
  provider_message_id text,
  sent_at timestamptz,
  last_error_code text,
  last_error_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (attempt_count <= max_attempts),
  CHECK (
    (provider = 'whatsapp_cloud_api' AND channel = 'whatsapp')
    OR (provider = 'klaviyo' AND channel IN ('email', 'sms') AND connection_id IS NOT NULL)
    OR (provider = 'bitespeed' AND channel = 'whatsapp' AND connection_id IS NOT NULL)
  ),
  CHECK (provider_status = 'connected' AND provider_health_status = 'healthy'),
  CHECK (frequency_count_at_check < frequency_limit),
  CHECK ((status = 'sent') = (sent_at IS NOT NULL)),
  CHECK (
    (purpose = 'marketing' AND consent_purpose = 'marketing')
    OR (purpose = 'transactional' AND consent_purpose = 'service')
  ),
  CHECK (
    (manual_approval_required AND manual_approved_by IS NOT NULL AND manual_approved_at IS NOT NULL)
    OR (NOT manual_approval_required AND manual_approved_by IS NULL AND manual_approved_at IS NULL)
  ),
  CHECK (
    (provider_capability_status = 'conditional' AND conditional_eligibility_verified_at IS NOT NULL)
    OR (provider_capability_status = 'verified' AND conditional_eligibility_verified_at IS NULL)
  ),
  CHECK (
    (status = 'sending' AND lease_owner IS NOT NULL AND lease_token IS NOT NULL AND lease_expires_at IS NOT NULL)
    OR (status <> 'sending' AND lease_owner IS NULL AND lease_token IS NULL AND lease_expires_at IS NULL)
  ),
  UNIQUE (id, client_id),
  UNIQUE (run_id, step_index),
  UNIQUE (client_id, idempotency_key),
  UNIQUE (client_id, provider, provider_idempotency_key),
  FOREIGN KEY (run_id, client_id)
    REFERENCES public.automation_runs(id, client_id)
    ON DELETE CASCADE,
  FOREIGN KEY (workflow_version_id, client_id, workflow_version_approval_status)
    REFERENCES public.automation_workflow_versions(id, client_id, approval_status),
  FOREIGN KEY (customer_profile_id, client_id)
    REFERENCES public.customer_profiles(id, client_id)
    ON DELETE CASCADE,
  FOREIGN KEY (consent_record_id, client_id, customer_profile_id, channel, consent_purpose, consent_status)
    REFERENCES public.customer_consent_records(id, client_id, customer_profile_id, channel, purpose, status)
    ON DELETE CASCADE,
  FOREIGN KEY (connection_id, client_id, provider)
    REFERENCES public.integration_connections(id, client_id, provider)
    ON DELETE SET NULL (connection_id)
);

CREATE INDEX IF NOT EXISTS idx_automation_dispatch_ledger_client_created
  ON public.automation_dispatch_ledger (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_automation_dispatch_ledger_claim
  ON public.automation_dispatch_ledger (status, next_retry_at, lease_expires_at, created_at, id)
  WHERE status IN ('queued', 'retryable', 'sending');

-- =============================================================================
-- 4. ANALYTICS DAILY ROLLUPS
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.analytics_daily_rollups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  metric_date date NOT NULL,
  channel text NOT NULL CHECK (btrim(channel) <> ''),
  dimension_type text NOT NULL DEFAULT 'all'
    CHECK (dimension_type IN ('all', 'product', 'category', 'cohort_month', 'segment', 'campaign', 'workflow')),
  dimension_key text NOT NULL DEFAULT 'all' CHECK (btrim(dimension_key) <> ''),
  inbound_messages integer NOT NULL DEFAULT 0 CHECK (inbound_messages >= 0),
  outbound_messages integer NOT NULL DEFAULT 0 CHECK (outbound_messages >= 0),
  active_customers integer NOT NULL DEFAULT 0 CHECK (active_customers >= 0),
  new_customers integer NOT NULL DEFAULT 0 CHECK (new_customers >= 0),
  repeat_customers integer NOT NULL DEFAULT 0 CHECK (repeat_customers >= 0),
  automation_runs_completed integer NOT NULL DEFAULT 0 CHECK (automation_runs_completed >= 0),
  orders_count integer NOT NULL DEFAULT 0 CHECK (orders_count >= 0),
  attributed_revenue_cents bigint NOT NULL DEFAULT 0 CHECK (attributed_revenue_cents >= 0),
  currency char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  source_watermark timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT
    (client_id, metric_date, channel, dimension_type, dimension_key, currency)
);

CREATE INDEX IF NOT EXISTS idx_analytics_daily_rollups_client_date
  ON public.analytics_daily_rollups
    (client_id, metric_date DESC, channel, dimension_type, dimension_key, currency);

-- =============================================================================
-- 5. UPDATED_AT & CLIENT_ID IMMUTABILITY TRIGGERS
-- =============================================================================

DO $$
DECLARE
  tbl text;
  updated_at_tables text[] := ARRAY[
    'integration_connections',
    'integration_credentials',
    'integration_webhooks',
    'integration_webhook_deliveries',
    'integration_sync_jobs',
    'customer_profiles',
    'customer_segments',
    'marketing_campaigns',
    'commerce_products',
    'commerce_product_variants',
    'commerce_checkouts',
    'commerce_orders',
    'automation_workflows',
    'automation_runs',
    'automation_dispatch_ledger',
    'analytics_daily_rollups'
  ];
  immutable_client_tables text[] := ARRAY[
    'integration_connections',
    'integration_credentials',
    'integration_webhooks',
    'integration_webhook_deliveries',
    'integration_sync_jobs',
    'customer_profiles',
    'customer_identities',
    'customer_events',
    'customer_segments',
    'marketing_campaigns',
    'customer_consent_records',
    'commerce_products',
    'commerce_product_variants',
    'commerce_order_items',
    'commerce_refunds',
    'commerce_checkouts',
    'customer_segment_memberships',
    'marketing_attributions',
    'automation_workflow_versions',
    'commerce_orders',
    'automation_workflows',
    'automation_runs',
    'automation_dispatch_ledger',
    'automation_step_logs',
    'analytics_daily_rollups'
  ];
BEGIN
  FOREACH tbl IN ARRAY updated_at_tables
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_retention_updated_at()',
      tbl, tbl
    );
  END LOOP;

  FOREACH tbl IN ARRAY immutable_client_tables
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_immutable_client_id ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_immutable_client_id BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.prevent_retention_client_id_change()',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- =============================================================================
-- 6. STRICT LEAST-PRIVILEGE GRANTS & TENANT-ISOLATED RLS POLICIES
-- =============================================================================

-- 6a. Credential table: ZERO privileges for PUBLIC, anon, and authenticated!
ALTER TABLE public.integration_credentials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.integration_credentials FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.integration_credentials TO service_role;

-- Raw webhook receipts and encrypted payloads are service_role-only.
ALTER TABLE public.integration_webhook_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.integration_webhook_deliveries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.integration_webhook_deliveries TO service_role;

-- Dispatch ledger contains consent/approval evidence and provider outcomes.
ALTER TABLE public.automation_dispatch_ledger ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.automation_dispatch_ledger FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.automation_dispatch_ledger TO service_role;

-- Consent evidence is read and written only by trusted server-side compliance checks.
ALTER TABLE public.customer_consent_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.customer_consent_records FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.customer_consent_records TO service_role;

-- 6b. Admin-configurable workspace tables (workflows & segments)
DO $$
DECLARE
  tbl text;
  admin_mutable_tables text[] := ARRAY[
    'customer_segments',
    'automation_workflows'
  ];
BEGIN
  FOREACH tbl IN ARRAY admin_mutable_tables
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated, service_role', tbl);

    EXECUTE format('DROP POLICY IF EXISTS %I_select_member ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_insert_admin ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_update_admin ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_delete_admin ON public.%I', tbl, tbl);

    EXECUTE format(
      'CREATE POLICY %I_select_member ON public.%I FOR SELECT TO authenticated USING (public.is_workspace_member(client_id))',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_insert_admin ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_workspace_admin(client_id))',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_update_admin ON public.%I FOR UPDATE TO authenticated USING (public.is_workspace_admin(client_id)) WITH CHECK (public.is_workspace_admin(client_id))',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_delete_admin ON public.%I FOR DELETE TO authenticated USING (public.is_workspace_admin(client_id))',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- 6c. Customer profiles: members read; admins may update safe descriptive fields only
--     (metric counters, LTV, and merge links remain service_role-controlled)
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.customer_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.customer_profiles TO authenticated;
GRANT UPDATE (
  display_name,
  first_name,
  last_name,
  locale,
  timezone,
  communication_preference,
  preferences,
  attributes,
  updated_at
) ON TABLE public.customer_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.customer_profiles TO service_role;

DROP POLICY IF EXISTS customer_profiles_select_member ON public.customer_profiles;
DROP POLICY IF EXISTS customer_profiles_update_admin ON public.customer_profiles;

CREATE POLICY customer_profiles_select_member
  ON public.customer_profiles
  FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(client_id));

CREATE POLICY customer_profiles_update_admin
  ON public.customer_profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_workspace_admin(client_id))
  WITH CHECK (public.is_workspace_admin(client_id));

-- 6d. Server/Worker-ingested & operational state tables:
--     authenticated workspace members can SELECT only (prevents spoofing connection status,
--     sync cursors, verified identities, orders, events, or workflow run logs from browser).
DO $$
DECLARE
  tbl text;
  read_only_member_tables text[] := ARRAY[
    'integration_connections',
    'integration_webhooks',
    'integration_sync_jobs',
    'marketing_campaigns',
    'commerce_products',
    'commerce_product_variants',
    'commerce_order_items',
    'commerce_refunds',
    'commerce_checkouts',
    'automation_workflow_versions',
    'marketing_attributions',
    'customer_identities',
    'customer_events',
    'customer_segment_memberships',
    'commerce_orders',
    'automation_runs',
    'automation_step_logs',
    'analytics_daily_rollups'
  ];
BEGIN
  FOREACH tbl IN ARRAY read_only_member_tables
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', tbl);
    EXECUTE format('GRANT SELECT ON TABLE public.%I TO authenticated', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO service_role', tbl);

    EXECUTE format('DROP POLICY IF EXISTS %I_select_member ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_select_member ON public.%I FOR SELECT TO authenticated USING (public.is_workspace_member(client_id))',
      tbl, tbl
    );
  END LOOP;
END;
$$;

COMMIT;
