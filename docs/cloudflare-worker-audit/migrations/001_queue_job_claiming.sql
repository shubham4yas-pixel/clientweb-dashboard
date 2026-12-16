-- =============================================================================
-- ClientWeb: Durable WhatsApp Queue Job Claiming & Reliability Migration
-- File: docs/cloudflare-worker-audit/migrations/001_queue_job_claiming.sql
--
-- Prerequisites verified by operator before running:
--   - Table `public.whatsapp_message_jobs` exists with `id uuid PRIMARY KEY`
--   - RLS is enabled on `public.whatsapp_message_jobs`
--   - `anon` and `authenticated` have NO privileges
--   - `service_role` has SELECT, INSERT, UPDATE, DELETE privileges
--
-- IMPORTANT: Review and execute this script manually in the Supabase SQL Editor.
-- This migration is idempotent and does NOT alter existing business/message tables.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Ensure required columns exist on public.whatsapp_message_jobs
-- -----------------------------------------------------------------------------

ALTER TABLE public.whatsapp_message_jobs
  ADD COLUMN IF NOT EXISTS client_id text,
  ADD COLUMN IF NOT EXISTS phone_number_id text,
  ADD COLUMN IF NOT EXISTS wa_id text,
  ADD COLUMN IF NOT EXISTS wa_message_id text,
  ADD COLUMN IF NOT EXISTS message_text text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS retry_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_retries integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS locked_by text,
  ADD COLUMN IF NOT EXISTS locked_at timestamptz,
  ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS queue_dispatched_at timestamptz,
  ADD COLUMN IF NOT EXISTS inbound_message_saved boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reply_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS reply_wa_message_id text,
  ADD COLUMN IF NOT EXISTS outbound_message_saved boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pending_reply_text text,
  ADD COLUMN IF NOT EXISTS last_error text,
  ADD COLUMN IF NOT EXISTS last_error_code text,
  ADD COLUMN IF NOT EXISTS next_retry_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS dead_lettered_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Ensure RLS remains enabled and roles remain least-privilege.
ALTER TABLE public.whatsapp_message_jobs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.whatsapp_message_jobs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.whatsapp_message_jobs TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Unique & operational indexes
-- -----------------------------------------------------------------------------

-- Non-partial unique index guarantees one durable job per incoming wa_message_id
-- while still permitting multiple NULLs if legacy rows omit wa_message_id.
CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_message_jobs_wa_message_id_unique
  ON public.whatsapp_message_jobs (wa_message_id);

CREATE INDEX IF NOT EXISTS idx_whatsapp_message_jobs_status_lease
  ON public.whatsapp_message_jobs (status, lease_expires_at);

CREATE INDEX IF NOT EXISTS idx_whatsapp_message_jobs_client_created
  ON public.whatsapp_message_jobs (client_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 3. Durable enqueue RPC (called by Worker fetch() before QUEUE.send)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enqueue_whatsapp_message_job(
  p_client_id text,
  p_phone_number_id text,
  p_wa_id text,
  p_wa_message_id text,
  p_message_text text,
  p_max_retries integer DEFAULT 5
)
RETURNS TABLE (
  job_id uuid,
  job_status text,
  inserted boolean,
  should_enqueue boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_client_id text := btrim(COALESCE(p_client_id, ''));
  v_phone_number_id text := btrim(COALESCE(p_phone_number_id, ''));
  v_wa_id text := btrim(COALESCE(p_wa_id, ''));
  v_wa_message_id text := btrim(COALESCE(p_wa_message_id, ''));
  v_message_text text := COALESCE(p_message_text, '');
  v_job_id uuid;
  v_status text;
  v_dispatched_at timestamptz;
BEGIN
  IF v_client_id = '' OR length(v_client_id) > 128 THEN
    RAISE EXCEPTION 'Invalid p_client_id' USING ERRCODE = '22023';
  END IF;

  IF v_phone_number_id = '' OR length(v_phone_number_id) > 64 THEN
    RAISE EXCEPTION 'Invalid p_phone_number_id' USING ERRCODE = '22023';
  END IF;

  IF v_wa_id = '' OR length(v_wa_id) > 64 THEN
    RAISE EXCEPTION 'Invalid p_wa_id' USING ERRCODE = '22023';
  END IF;

  IF v_wa_message_id = '' OR length(v_wa_message_id) > 255 THEN
    RAISE EXCEPTION 'Invalid p_wa_message_id' USING ERRCODE = '22023';
  END IF;

  IF btrim(v_message_text) = '' OR length(v_message_text) > 16384 THEN
    RAISE EXCEPTION 'Invalid p_message_text' USING ERRCODE = '22023';
  END IF;

  IF p_max_retries IS NULL OR p_max_retries < 1 OR p_max_retries > 20 THEN
    RAISE EXCEPTION 'p_max_retries must be between 1 and 20' USING ERRCODE = '22023';
  END IF;

  -- Tenant integrity check: client_id must own the supplied phone_number_id.
  IF NOT EXISTS (
    SELECT 1
    FROM public.clients c
    WHERE c.id = v_client_id
      AND c.whatsapp_phone_number_id = v_phone_number_id
  ) THEN
    RAISE EXCEPTION 'Phone number ID does not match client_id' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.whatsapp_message_jobs (
    client_id,
    phone_number_id,
    wa_id,
    wa_message_id,
    message_text,
    status,
    max_retries,
    created_at,
    updated_at
  )
  VALUES (
    v_client_id,
    v_phone_number_id,
    v_wa_id,
    v_wa_message_id,
    v_message_text,
    'pending',
    p_max_retries,
    now(),
    now()
  )
  ON CONFLICT (wa_message_id) DO NOTHING
  RETURNING id, status, queue_dispatched_at
  INTO v_job_id, v_status, v_dispatched_at;

  IF FOUND THEN
    RETURN QUERY SELECT v_job_id, v_status, true, true;
    RETURN;
  END IF;

  SELECT j.id, j.status, j.queue_dispatched_at
  INTO v_job_id, v_status, v_dispatched_at
  FROM public.whatsapp_message_jobs j
  WHERE j.wa_message_id = v_wa_message_id
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Failed to resolve existing job for wa_message_id' USING ERRCODE = 'P0001';
  END IF;

  -- Re-enqueue only if the prior webhook attempt persisted the job but failed
  -- before dispatching to Cloudflare Queue.
  RETURN QUERY SELECT
    v_job_id,
    v_status,
    false,
    (v_status = 'pending' AND v_dispatched_at IS NULL);
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Mark queue dispatch timestamp (best-effort after MESSAGE_QUEUE.send)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.mark_whatsapp_job_queued(
  p_job_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_job_id IS NULL THEN
    RAISE EXCEPTION 'p_job_id is required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.whatsapp_message_jobs
  SET
    queue_dispatched_at = COALESCE(queue_dispatched_at, now()),
    updated_at = now()
  WHERE id = p_job_id;

  RETURN FOUND;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. Atomic job claiming RPC (FOR UPDATE SKIP LOCKED + bounded lease)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.claim_whatsapp_message_job(
  p_job_id uuid,
  p_worker_id text,
  p_lease_seconds integer DEFAULT 90
)
RETURNS TABLE (
  claimed boolean,
  claim_status text,
  job_id uuid,
  client_id text,
  phone_number_id text,
  wa_id text,
  wa_message_id text,
  message_text text,
  status text,
  retry_count integer,
  max_retries integer,
  inbound_message_saved boolean,
  reply_status text,
  reply_wa_message_id text,
  outbound_message_saved boolean,
  pending_reply_text text,
  lease_expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_worker_id text := btrim(COALESCE(p_worker_id, ''));
  v_now timestamptz := clock_timestamp();
  v_job public.whatsapp_message_jobs%ROWTYPE;
  v_next_retry integer;
  v_existing_status text;
BEGIN
  IF p_job_id IS NULL THEN
    RAISE EXCEPTION 'p_job_id is required' USING ERRCODE = '22023';
  END IF;

  IF v_worker_id = '' OR length(v_worker_id) > 128 THEN
    RAISE EXCEPTION 'Invalid p_worker_id' USING ERRCODE = '22023';
  END IF;

  IF p_lease_seconds IS NULL OR p_lease_seconds < 15 OR p_lease_seconds > 300 THEN
    RAISE EXCEPTION 'p_lease_seconds must be between 15 and 300' USING ERRCODE = '22023';
  END IF;

  -- Lock the target job row non-blockingly so concurrent consumers cannot claim
  -- or race on the same job at the same time.
  SELECT j.*
  INTO v_job
  FROM public.whatsapp_message_jobs j
  WHERE j.id = p_job_id
  FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    -- Either the row does not exist or another transaction currently holds the lock.
    SELECT j.status
    INTO v_existing_status
    FROM public.whatsapp_message_jobs j
    WHERE j.id = p_job_id
    LIMIT 1;

    RETURN QUERY SELECT
      false,
      CASE WHEN v_existing_status IS NULL THEN 'not_found' ELSE 'locked' END,
      p_job_id,
      NULL::text, NULL::text, NULL::text, NULL::text, NULL::text,
      v_existing_status,
      0, 0,
      false, NULL::text, NULL::text, false, NULL::text,
      NULL::timestamptz;
    RETURN;
  END IF;

  -- Completed and dead-lettered jobs must never be reprocessed automatically.
  IF v_job.status = 'completed' THEN
    RETURN QUERY SELECT
      false, 'already_completed',
      v_job.id, v_job.client_id, v_job.phone_number_id, v_job.wa_id,
      v_job.wa_message_id, v_job.message_text, v_job.status,
      v_job.retry_count, v_job.max_retries,
      v_job.inbound_message_saved, v_job.reply_status, v_job.reply_wa_message_id,
      v_job.outbound_message_saved, v_job.pending_reply_text, v_job.lease_expires_at;
    RETURN;
  END IF;

  IF v_job.status = 'dead_letter' THEN
    RETURN QUERY SELECT
      false, 'dead_letter',
      v_job.id, v_job.client_id, v_job.phone_number_id, v_job.wa_id,
      v_job.wa_message_id, v_job.message_text, v_job.status,
      v_job.retry_count, v_job.max_retries,
      v_job.inbound_message_saved, v_job.reply_status, v_job.reply_wa_message_id,
      v_job.outbound_message_saved, v_job.pending_reply_text, v_job.lease_expires_at;
    RETURN;
  END IF;

  -- Active lease owned by another consumer.
  IF v_job.status = 'processing'
     AND v_job.lease_expires_at IS NOT NULL
     AND v_job.lease_expires_at > v_now THEN
    RETURN QUERY SELECT
      false, 'lease_active',
      v_job.id, v_job.client_id, v_job.phone_number_id, v_job.wa_id,
      v_job.wa_message_id, v_job.message_text, v_job.status,
      v_job.retry_count, v_job.max_retries,
      v_job.inbound_message_saved, v_job.reply_status, v_job.reply_wa_message_id,
      v_job.outbound_message_saved, v_job.pending_reply_text, v_job.lease_expires_at;
    RETURN;
  END IF;

  -- Only pending, failed, or expired-processing jobs are eligible.
  IF v_job.status NOT IN ('pending', 'failed', 'processing') THEN
    RETURN QUERY SELECT
      false, 'invalid_status',
      v_job.id, v_job.client_id, v_job.phone_number_id, v_job.wa_id,
      v_job.wa_message_id, v_job.message_text, v_job.status,
      v_job.retry_count, v_job.max_retries,
      v_job.inbound_message_saved, v_job.reply_status, v_job.reply_wa_message_id,
      v_job.outbound_message_saved, v_job.pending_reply_text, v_job.lease_expires_at;
    RETURN;
  END IF;

  -- Keep retry_count = 0 on the initial claim; increment on retry / expired lease reclaim.
  IF v_job.status = 'pending' AND v_job.locked_at IS NULL THEN
    v_next_retry := v_job.retry_count;
  ELSE
    v_next_retry := v_job.retry_count + 1;
  END IF;

  IF v_next_retry > v_job.max_retries THEN
    UPDATE public.whatsapp_message_jobs AS j
    SET
      status = 'dead_letter',
      dead_lettered_at = COALESCE(j.dead_lettered_at, v_now),
      locked_by = NULL,
      locked_at = NULL,
      lease_expires_at = NULL,
      last_error_code = COALESCE(j.last_error_code, 'max_retries_exceeded'),
      updated_at = v_now
    WHERE j.id = v_job.id
    RETURNING j.* INTO v_job;

    RETURN QUERY SELECT
      false, 'max_retries_exceeded',
      v_job.id, v_job.client_id, v_job.phone_number_id, v_job.wa_id,
      v_job.wa_message_id, v_job.message_text, v_job.status,
      v_job.retry_count, v_job.max_retries,
      v_job.inbound_message_saved, v_job.reply_status, v_job.reply_wa_message_id,
      v_job.outbound_message_saved, v_job.pending_reply_text, v_job.lease_expires_at;
    RETURN;
  END IF;

  UPDATE public.whatsapp_message_jobs AS j
  SET
    status = 'processing',
    retry_count = v_next_retry,
    locked_by = v_worker_id,
    locked_at = v_now,
    lease_expires_at = v_now + make_interval(secs => p_lease_seconds),
    next_retry_at = NULL,
    updated_at = v_now
  WHERE j.id = v_job.id
  RETURNING j.* INTO v_job;

  RETURN QUERY SELECT
    true, 'claimed',
    v_job.id, v_job.client_id, v_job.phone_number_id, v_job.wa_id,
    v_job.wa_message_id, v_job.message_text, v_job.status,
    v_job.retry_count, v_job.max_retries,
    v_job.inbound_message_saved, v_job.reply_status, v_job.reply_wa_message_id,
    v_job.outbound_message_saved, v_job.pending_reply_text, v_job.lease_expires_at;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. Fencing-checked state transition RPCs for the active consumer lease
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.record_whatsapp_inbound_saved(
  p_job_id uuid,
  p_worker_id text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_worker_id text := btrim(COALESCE(p_worker_id, ''));
BEGIN
  IF p_job_id IS NULL OR v_worker_id = '' THEN
    RAISE EXCEPTION 'p_job_id and p_worker_id are required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.whatsapp_message_jobs
  SET
    inbound_message_saved = true,
    updated_at = now()
  WHERE id = p_job_id
    AND status = 'processing'
    AND locked_by = v_worker_id;

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_whatsapp_reply_sent(
  p_job_id uuid,
  p_worker_id text,
  p_reply_wa_message_id text DEFAULT NULL,
  p_pending_reply_text text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_worker_id text := btrim(COALESCE(p_worker_id, ''));
  v_reply_id text := NULLIF(btrim(COALESCE(p_reply_wa_message_id, '')), '');
BEGIN
  IF p_job_id IS NULL OR v_worker_id = '' THEN
    RAISE EXCEPTION 'p_job_id and p_worker_id are required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.whatsapp_message_jobs
  SET
    reply_status = 'sent',
    reply_wa_message_id = COALESCE(v_reply_id, reply_wa_message_id),
    pending_reply_text = COALESCE(p_pending_reply_text, pending_reply_text),
    updated_at = now()
  WHERE id = p_job_id
    AND status = 'processing'
    AND locked_by = v_worker_id;

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_whatsapp_message_job(
  p_job_id uuid,
  p_worker_id text,
  p_reply_status text DEFAULT 'sent',
  p_reply_wa_message_id text DEFAULT NULL,
  p_outbound_saved boolean DEFAULT true
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_worker_id text := btrim(COALESCE(p_worker_id, ''));
  v_reply_status text := btrim(COALESCE(p_reply_status, 'sent'));
  v_reply_id text := NULLIF(btrim(COALESCE(p_reply_wa_message_id, '')), '');
BEGIN
  IF p_job_id IS NULL OR v_worker_id = '' THEN
    RAISE EXCEPTION 'p_job_id and p_worker_id are required' USING ERRCODE = '22023';
  END IF;

  IF v_reply_status NOT IN ('sent', 'skipped', 'failed') THEN
    RAISE EXCEPTION 'Invalid p_reply_status' USING ERRCODE = '22023';
  END IF;

  UPDATE public.whatsapp_message_jobs
  SET
    status = 'completed',
    inbound_message_saved = true,
    reply_status = v_reply_status,
    reply_wa_message_id = COALESCE(v_reply_id, reply_wa_message_id),
    outbound_message_saved = COALESCE(p_outbound_saved, false),
    pending_reply_text = NULL,
    locked_by = NULL,
    locked_at = NULL,
    lease_expires_at = NULL,
    next_retry_at = NULL,
    last_error = NULL,
    last_error_code = NULL,
    completed_at = now(),
    updated_at = now()
  WHERE id = p_job_id
    AND status = 'processing'
    AND locked_by = v_worker_id;

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.fail_whatsapp_message_job(
  p_job_id uuid,
  p_worker_id text,
  p_error_message text,
  p_error_code text DEFAULT NULL,
  p_permanent boolean DEFAULT false,
  p_retry_after_seconds integer DEFAULT NULL
)
RETURNS TABLE (
  job_id uuid,
  job_status text,
  retry_count integer,
  dead_lettered boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_worker_id text := NULLIF(btrim(COALESCE(p_worker_id, '')), '');
  v_now timestamptz := clock_timestamp();
  v_job public.whatsapp_message_jobs%ROWTYPE;
  v_dead_letter boolean;
  v_delay integer;
  v_error_msg text := left(COALESCE(NULLIF(btrim(p_error_message), ''), 'Unknown processing error'), 1000);
  v_error_code text := left(COALESCE(NULLIF(btrim(p_error_code), ''), 'unknown'), 64);
BEGIN
  IF p_job_id IS NULL THEN
    RAISE EXCEPTION 'p_job_id is required' USING ERRCODE = '22023';
  END IF;

  IF p_retry_after_seconds IS NOT NULL AND (p_retry_after_seconds < 1 OR p_retry_after_seconds > 43200) THEN
    RAISE EXCEPTION 'p_retry_after_seconds must be between 1 and 43200' USING ERRCODE = '22023';
  END IF;

  SELECT j.*
  INTO v_job
  FROM public.whatsapp_message_jobs j
  WHERE j.id = p_job_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job % not found', p_job_id USING ERRCODE = 'P0002';
  END IF;

  -- Never regress a completed job or clobber another active worker's lock.
  IF v_job.status = 'completed' THEN
    RETURN QUERY SELECT v_job.id, v_job.status, v_job.retry_count, false;
    RETURN;
  END IF;

  IF v_job.status = 'processing'
     AND v_job.locked_by IS NOT NULL
     AND v_worker_id IS NOT NULL
     AND v_job.locked_by <> v_worker_id
     AND v_job.lease_expires_at IS NOT NULL
     AND v_job.lease_expires_at > v_now THEN
    RETURN QUERY SELECT v_job.id, v_job.status, v_job.retry_count, false;
    RETURN;
  END IF;

  v_dead_letter := COALESCE(p_permanent, false) OR (v_job.retry_count >= v_job.max_retries);
  v_delay := COALESCE(p_retry_after_seconds, LEAST(300, (5 * power(2, GREATEST(0, v_job.retry_count)))::integer));

  UPDATE public.whatsapp_message_jobs AS j
  SET
    status = CASE WHEN v_dead_letter THEN 'dead_letter' ELSE 'failed' END,
    dead_lettered_at = CASE WHEN v_dead_letter THEN COALESCE(j.dead_lettered_at, v_now) ELSE j.dead_lettered_at END,
    next_retry_at = CASE WHEN v_dead_letter THEN NULL ELSE v_now + make_interval(secs => v_delay) END,
    locked_by = NULL,
    locked_at = NULL,
    lease_expires_at = NULL,
    last_error = v_error_msg,
    last_error_code = v_error_code,
    updated_at = v_now
  WHERE j.id = v_job.id
  RETURNING j.* INTO v_job;

  RETURN QUERY SELECT v_job.id, v_job.status, v_job.retry_count, v_dead_letter;
END;
$$;

-- -----------------------------------------------------------------------------
-- 7. Restrict RPC execution strictly to service_role
-- -----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.enqueue_whatsapp_message_job(text, text, text, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_whatsapp_message_job(text, text, text, text, text, integer) TO service_role;

REVOKE ALL ON FUNCTION public.mark_whatsapp_job_queued(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_whatsapp_job_queued(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.claim_whatsapp_message_job(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_whatsapp_message_job(uuid, text, integer) TO service_role;

REVOKE ALL ON FUNCTION public.record_whatsapp_inbound_saved(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_whatsapp_inbound_saved(uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.record_whatsapp_reply_sent(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_whatsapp_reply_sent(uuid, text, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.complete_whatsapp_message_job(uuid, text, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_whatsapp_message_job(uuid, text, text, text, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.fail_whatsapp_message_job(uuid, text, text, text, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_whatsapp_message_job(uuid, text, text, text, boolean, integer) TO service_role;

COMMIT;
