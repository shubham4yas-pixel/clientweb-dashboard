-- =============================================================================
-- ClientWeb: Public Demo Request Leads & Platform-Admin-Only RLS Migration
-- File: docs/migrations/002_demo_leads.sql
--
-- Security Model:
--   1. Public website visitors can ONLY submit via POST /api/demo-request, which
--      validates, rate-limits, and inserts using server-side service_role.
--   2. `anon` and `PUBLIC` have ZERO table privileges on `demo_leads` and
--      `platform_admins`.
--   3. Ordinary workspace owners, workspace admins, and staff (from
--      `public.business_users`) CANNOT read, list, or update `public.demo_leads`.
--   4. ONLY users explicitly registered in `public.platform_admins` can read or
--      update `public.demo_leads` through authenticated RLS queries, AND server-side
--      code additionally enforces `PLATFORM_LEAD_ADMIN_USER_IDS` (fail-closed).
--
-- IMPORTANT: Run manually in the Supabase SQL Editor, then explicitly grant your
-- platform administrator Auth user UUID access in `public.platform_admins`.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Platform Administrator Allowlist Table (Hidden from anon & authenticated)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id uuid PRIMARY KEY,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

-- Neither public visitors nor ordinary signed-in users may read/enumerate
-- who holds platform admin privileges.
REVOKE ALL ON TABLE public.platform_admins FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.platform_admins TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Security-Definer Predicate Checked by RLS (Fails Closed When Empty)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_platform_lead_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.platform_admins pa
      WHERE pa.user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_platform_lead_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_lead_admin() TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. Demo Leads Table & Strict Least-Privilege RLS Policies
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.demo_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  name text NOT NULL,
  business_name text NOT NULL,
  work_email text NOT NULL,
  whatsapp_number text,
  business_type text NOT NULL,
  automation_goal text NOT NULL,
  notification_status text NOT NULL DEFAULT 'pending'
    CHECK (notification_status IN ('pending', 'sent', 'failed', 'not_configured')),
  notification_attempts integer NOT NULL DEFAULT 0,
  notification_error text,
  notification_sent_at timestamptz,
  email_provider_id text,
  lead_status text NOT NULL DEFAULT 'new'
    CHECK (lead_status IN ('new', 'contacted', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_demo_leads_created_at
  ON public.demo_leads (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_demo_leads_notification_status
  ON public.demo_leads (notification_status, created_at DESC);

ALTER TABLE public.demo_leads ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.demo_leads FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.demo_leads TO authenticated;
GRANT UPDATE (lead_status, updated_at) ON TABLE public.demo_leads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.demo_leads TO service_role;

-- Clean up any older policy names if present, then enforce platform-admin-only RLS.
DROP POLICY IF EXISTS demo_leads_select_owner_admin ON public.demo_leads;
DROP POLICY IF EXISTS demo_leads_update_owner_admin ON public.demo_leads;
DROP POLICY IF EXISTS demo_leads_select_platform_admin ON public.demo_leads;
DROP POLICY IF EXISTS demo_leads_update_platform_admin ON public.demo_leads;

CREATE POLICY demo_leads_select_platform_admin
  ON public.demo_leads
  FOR SELECT
  TO authenticated
  USING (public.is_platform_lead_admin());

CREATE POLICY demo_leads_update_platform_admin
  ON public.demo_leads
  FOR UPDATE
  TO authenticated
  USING (public.is_platform_lead_admin())
  WITH CHECK (public.is_platform_lead_admin());

COMMIT;

-- =============================================================================
-- Manual Post-Migration Step (Execute Separately in Supabase SQL Editor):
-- Insert ONLY the verified Supabase Auth UUID(s) of platform administrators:
--
--   INSERT INTO public.platform_admins (user_id, notes)
--   VALUES ('<PLATFORM_ADMIN_USER_UUID>', 'Primary ClientWeb platform administrator')
--   ON CONFLICT (user_id) DO NOTHING;
-- =============================================================================
