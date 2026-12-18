-- ClientWeb 004 pre-migration read-only catalog audit
-- Target: existing ClientWeb Supabase project only. Run manually only after separate authorization.
-- Every statement is SELECT-only and compares catalog state with the unexecuted migration.
-- Do not treat this script as migration execution or as proof of live state before it is run.
-- Expected inventory: 25 tables, 42 named indexes, 63 foreign keys, 28 policies,
-- 6 functions and 42 triggers. Counts are tied to migration 004 and tests guard drift.

-- 1. PostgreSQL version, roles, and verified migration prerequisites.
SELECT current_setting('server_version') AS server_version,
       current_setting('server_version_num')::integer AS server_version_num,
       current_database() AS database_name, current_schema() AS current_schema;
SELECT rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb
FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') ORDER BY rolname;
SELECT table_name,column_name,data_type,is_nullable FROM information_schema.columns
WHERE table_schema='public' AND ((table_name='clients' AND column_name='id') OR
 (table_name='business_users' AND column_name IN ('user_id','client_id','role')))
ORDER BY table_name,ordinal_position;
SELECT conrelid::regclass AS table_name,conname,contype,pg_get_constraintdef(oid) AS definition
FROM pg_constraint WHERE connamespace='public'::regnamespace AND
 ((conrelid=to_regclass('public.clients') AND contype='p') OR
  (conrelid=to_regclass('public.business_users') AND contype IN ('p','u','c')))
ORDER BY table_name,conname;

-- 2. Existing production table/RLS baseline and every proposed retention table/RLS state.
SELECT c.relname AS table_name,c.relrowsecurity AS rls_enabled,c.relforcerowsecurity AS rls_forced
FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind='r'
 AND c.relname IN ('clients', 'business_users', 'client_settings', 'whatsapp_messages', 'customer_memory', 'whatsapp_message_jobs', 'demo_leads', 'platform_admins') ORDER BY c.relname;
WITH expected(table_name,expected_foreign_keys) AS (VALUES
  ('integration_connections', 1), ('integration_credentials', 2),
  ('integration_webhooks', 2), ('integration_sync_jobs', 2),
  ('marketing_campaigns', 2), ('customer_profiles', 2),
  ('customer_identities', 2), ('customer_events', 3),
  ('integration_webhook_deliveries', 3), ('customer_consent_records', 3),
  ('customer_segments', 1), ('customer_segment_memberships', 3),
  ('commerce_orders', 3), ('commerce_products', 2),
  ('commerce_product_variants', 2), ('commerce_order_items', 3),
  ('commerce_refunds', 2), ('commerce_checkouts', 4),
  ('marketing_attributions', 4), ('automation_workflows', 1),
  ('automation_workflow_versions', 2), ('automation_runs', 5),
  ('automation_step_logs', 2), ('automation_dispatch_ledger', 6),
  ('analytics_daily_rollups', 1)
)
SELECT e.table_name,e.expected_foreign_keys,c.oid IS NOT NULL AS currently_exists,
       c.relrowsecurity AS rls_enabled,c.relforcerowsecurity AS rls_forced
FROM expected e LEFT JOIN pg_class c ON c.relnamespace='public'::regnamespace
 AND c.relname=e.table_name AND c.relkind='r' ORDER BY e.table_name;

-- Expected PRIMARY KEY / UNIQUE / CHECK / FOREIGN KEY counts for all 25 tables.
WITH expected(table_name,primary_keys,unique_constraints,check_constraints,foreign_keys) AS (VALUES
  ('integration_connections',1,2,6,1), ('integration_credentials',1,1,6,2),
  ('integration_webhooks',1,1,4,2), ('integration_sync_jobs',1,1,10,2),
  ('marketing_campaigns',1,2,6,2), ('customer_profiles',1,1,9,2),
  ('customer_identities',1,1,4,2), ('customer_events',1,2,4,3),
  ('integration_webhook_deliveries',1,3,20,3), ('customer_consent_records',1,2,5,3),
  ('customer_segments',1,2,3,1), ('customer_segment_memberships',1,1,0,3),
  ('commerce_orders',1,5,6,3), ('commerce_products',1,2,4,2),
  ('commerce_product_variants',1,2,3,2), ('commerce_order_items',1,1,6,3),
  ('commerce_refunds',1,1,4,2), ('commerce_checkouts',1,1,6,4),
  ('marketing_attributions',1,1,3,4), ('automation_workflows',1,1,5,1),
  ('automation_workflow_versions',1,3,4,2), ('automation_runs',1,2,5,5),
  ('automation_step_logs',1,1,4,2), ('automation_dispatch_ledger',1,4,25,6),
  ('analytics_daily_rollups',1,1,12,1)
), actual AS (
  SELECT conrelid,
    count(*) FILTER (WHERE contype='p') AS primary_keys,
    count(*) FILTER (WHERE contype='u') AS unique_constraints,
    count(*) FILTER (WHERE contype='c') AS check_constraints,
    count(*) FILTER (WHERE contype='f') AS foreign_keys
  FROM pg_constraint WHERE connamespace='public'::regnamespace GROUP BY conrelid
)
SELECT e.table_name,e.primary_keys,e.unique_constraints,e.check_constraints,e.foreign_keys,
       c.oid IS NOT NULL AS currently_exists,
       COALESCE(a.primary_keys,0) AS current_primary_keys,
       COALESCE(a.unique_constraints,0) AS current_unique_constraints,
       COALESCE(a.check_constraints,0) AS current_check_constraints,
       COALESCE(a.foreign_keys,0) AS current_foreign_keys
FROM expected e
LEFT JOIN pg_class c ON c.relnamespace='public'::regnamespace AND c.relname=e.table_name AND c.relkind='r'
LEFT JOIN actual a ON a.conrelid=c.oid ORDER BY e.table_name;
SELECT conrelid::regclass AS table_name,conname,contype,
       pg_get_constraintdef(oid) AS current_definition,convalidated
FROM pg_constraint WHERE connamespace='public'::regnamespace
 AND conrelid IN (SELECT oid FROM pg_class WHERE relnamespace='public'::regnamespace
   AND relname IN ('integration_connections','integration_credentials','integration_webhooks',
   'integration_sync_jobs','marketing_campaigns','customer_profiles','customer_identities',
   'customer_events','integration_webhook_deliveries','customer_consent_records',
   'customer_segments','customer_segment_memberships','commerce_orders','commerce_products',
   'commerce_product_variants','commerce_order_items','commerce_refunds','commerce_checkouts',
   'marketing_attributions','automation_workflows','automation_workflow_versions',
   'automation_runs','automation_step_logs','automation_dispatch_ledger','analytics_daily_rollups'))
ORDER BY table_name,contype,conname;

-- 3. The exact expected migration policies and current definitions (28 policies).
WITH expected(table_name,policy_name,policy_command,using_expression,check_expression) AS (VALUES
  ('integration_connections', 'integration_connections_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('integration_webhooks', 'integration_webhooks_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('integration_sync_jobs', 'integration_sync_jobs_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('marketing_campaigns', 'marketing_campaigns_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('commerce_products', 'commerce_products_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('commerce_product_variants', 'commerce_product_variants_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('commerce_order_items', 'commerce_order_items_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('commerce_refunds', 'commerce_refunds_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('commerce_checkouts', 'commerce_checkouts_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('automation_workflow_versions', 'automation_workflow_versions_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('marketing_attributions', 'marketing_attributions_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('customer_identities', 'customer_identities_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('customer_events', 'customer_events_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('customer_segment_memberships', 'customer_segment_memberships_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('commerce_orders', 'commerce_orders_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('automation_runs', 'automation_runs_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('automation_step_logs', 'automation_step_logs_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('analytics_daily_rollups', 'analytics_daily_rollups_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('customer_segments', 'customer_segments_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('customer_segments', 'customer_segments_insert_admin', 'INSERT', NULL, 'public.is_workspace_admin(client_id)'),
  ('customer_segments', 'customer_segments_update_admin', 'UPDATE', 'public.is_workspace_admin(client_id)', 'public.is_workspace_admin(client_id)'),
  ('customer_segments', 'customer_segments_delete_admin', 'DELETE', 'public.is_workspace_admin(client_id)', NULL),
  ('automation_workflows', 'automation_workflows_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('automation_workflows', 'automation_workflows_insert_admin', 'INSERT', NULL, 'public.is_workspace_admin(client_id)'),
  ('automation_workflows', 'automation_workflows_update_admin', 'UPDATE', 'public.is_workspace_admin(client_id)', 'public.is_workspace_admin(client_id)'),
  ('automation_workflows', 'automation_workflows_delete_admin', 'DELETE', 'public.is_workspace_admin(client_id)', NULL),
  ('customer_profiles', 'customer_profiles_select_member', 'SELECT', 'public.is_workspace_member(client_id)', NULL),
  ('customer_profiles', 'customer_profiles_update_admin', 'UPDATE', 'public.is_workspace_admin(client_id)', 'public.is_workspace_admin(client_id)')
)
SELECT e.table_name,e.policy_name,e.policy_command,ARRAY['authenticated']::name[] AS expected_roles,
 'PERMISSIVE' AS expected_permissive,e.using_expression AS expected_using,
 e.check_expression AS expected_with_check,p.policyname IS NOT NULL AS currently_exists,
 p.cmd AS current_command,p.permissive AS current_permissive,p.roles AS current_roles,
 p.qual AS current_using,p.with_check AS current_with_check
FROM expected e LEFT JOIN pg_policies p ON p.schemaname='public'
 AND p.tablename=e.table_name AND p.policyname=e.policy_name ORDER BY e.table_name,e.policy_name;
SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
FROM pg_policies WHERE schemaname='public' AND tablename IN ('integration_connections', 'integration_credentials', 'integration_webhooks', 'integration_sync_jobs', 'marketing_campaigns', 'customer_profiles', 'customer_identities', 'customer_events', 'integration_webhook_deliveries', 'customer_consent_records', 'customer_segments', 'customer_segment_memberships', 'commerce_orders', 'commerce_products', 'commerce_product_variants', 'commerce_order_items', 'commerce_refunds', 'commerce_checkouts', 'marketing_attributions', 'automation_workflows', 'automation_workflow_versions', 'automation_runs', 'automation_step_logs', 'automation_dispatch_ledger', 'analytics_daily_rollups')
ORDER BY tablename,policyname;

-- 4. The 42 named indexes and any existing definitions that could conflict.
WITH expected(index_name) AS (VALUES
  ('idx_integration_connections_client_provider_unassigned'),
  ('idx_integration_connections_client_provider_account'),
  ('idx_integration_connections_client_status'),
  ('idx_integration_credentials_client_conn'),
  ('idx_integration_webhooks_client_status'),
  ('idx_integration_sync_jobs_client_created'),
  ('idx_integration_sync_jobs_status_retry'),
  ('idx_integration_sync_jobs_claim'),
  ('idx_marketing_campaigns_client_updated'),
  ('idx_customer_profiles_active_wa_id'),
  ('idx_customer_profiles_active_email'),
  ('idx_customer_profiles_active_phone'),
  ('idx_customer_profiles_client_last_seen'),
  ('idx_customer_identities_profile'),
  ('idx_customer_events_client_occurred'),
  ('idx_customer_events_profile_occurred'),
  ('idx_customer_events_type_occurred'),
  ('idx_integration_webhook_deliveries_client_received'),
  ('idx_integration_webhook_deliveries_claim'),
  ('idx_integration_webhook_deliveries_payload_expiry'),
  ('idx_customer_consent_records_profile_channel'),
  ('idx_customer_segment_memberships_segment'),
  ('idx_commerce_orders_client_placed'),
  ('idx_commerce_orders_profile_placed'),
  ('idx_commerce_products_client_updated'),
  ('idx_commerce_product_variants_product'),
  ('idx_commerce_order_items_order'),
  ('idx_commerce_order_items_product'),
  ('idx_commerce_refunds_order_created'),
  ('idx_commerce_checkouts_client_status'),
  ('idx_commerce_checkouts_customer_created'),
  ('idx_marketing_attributions_order'),
  ('idx_marketing_attributions_campaign'),
  ('idx_automation_workflows_client_status'),
  ('idx_automation_workflow_versions_workflow'),
  ('idx_automation_runs_client_created'),
  ('idx_automation_runs_workflow_status'),
  ('idx_automation_runs_due'),
  ('idx_automation_step_logs_run'),
  ('idx_automation_dispatch_ledger_client_created'),
  ('idx_automation_dispatch_ledger_claim'),
  ('idx_analytics_daily_rollups_client_date')
)
SELECT e.index_name,i.tablename AS current_table,i.indexdef AS current_definition,
       i.indexname IS NOT NULL AS currently_exists
FROM expected e LEFT JOIN pg_indexes i ON i.schemaname='public' AND i.indexname=e.index_name
ORDER BY e.index_name;
SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public'
 AND tablename IN ('integration_connections', 'integration_credentials', 'integration_webhooks', 'integration_sync_jobs', 'marketing_campaigns', 'customer_profiles', 'customer_identities', 'customer_events', 'integration_webhook_deliveries', 'customer_consent_records', 'customer_segments', 'customer_segment_memberships', 'commerce_orders', 'commerce_products', 'commerce_product_variants', 'commerce_order_items', 'commerce_refunds', 'commerce_checkouts', 'marketing_attributions', 'automation_workflows', 'automation_workflow_versions', 'automation_runs', 'automation_step_logs', 'automation_dispatch_ledger', 'analytics_daily_rollups') ORDER BY tablename,indexname;

-- 5. Expected 63 FKs by table and every current definition, including composite tenant/provider keys.
WITH expected(table_name,expected_count) AS (VALUES
  ('integration_connections', 1),
  ('integration_credentials', 2),
  ('integration_webhooks', 2),
  ('integration_sync_jobs', 2),
  ('marketing_campaigns', 2),
  ('customer_profiles', 2),
  ('customer_identities', 2),
  ('customer_events', 3),
  ('integration_webhook_deliveries', 3),
  ('customer_consent_records', 3),
  ('customer_segments', 1),
  ('customer_segment_memberships', 3),
  ('commerce_orders', 3),
  ('commerce_products', 2),
  ('commerce_product_variants', 2),
  ('commerce_order_items', 3),
  ('commerce_refunds', 2),
  ('commerce_checkouts', 4),
  ('marketing_attributions', 4),
  ('automation_workflows', 1),
  ('automation_workflow_versions', 2),
  ('automation_runs', 5),
  ('automation_step_logs', 2),
  ('automation_dispatch_ledger', 6),
  ('analytics_daily_rollups', 1)
), actual AS (SELECT conrelid,count(*) AS actual_count FROM pg_constraint
 WHERE contype='f' GROUP BY conrelid)
SELECT e.table_name,e.expected_count,COALESCE(a.actual_count,0) AS current_count,
 c.oid IS NOT NULL AS table_currently_exists FROM expected e
LEFT JOIN pg_class c ON c.relnamespace='public'::regnamespace AND c.relname=e.table_name AND c.relkind='r'
LEFT JOIN actual a ON a.conrelid=c.oid ORDER BY e.table_name;
SELECT conrelid::regclass AS table_name,conname,pg_get_constraintdef(oid) AS current_definition,convalidated
FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace
 AND conrelid IN (SELECT c.oid FROM pg_class c WHERE c.relnamespace='public'::regnamespace
 AND c.relname IN ('integration_connections', 'integration_credentials', 'integration_webhooks', 'integration_sync_jobs', 'marketing_campaigns', 'customer_profiles', 'customer_identities', 'customer_events', 'integration_webhook_deliveries', 'customer_consent_records', 'customer_segments', 'customer_segment_memberships', 'commerce_orders', 'commerce_products', 'commerce_product_variants', 'commerce_order_items', 'commerce_refunds', 'commerce_checkouts', 'marketing_attributions', 'automation_workflows', 'automation_workflow_versions', 'automation_runs', 'automation_step_logs', 'automation_dispatch_ledger', 'analytics_daily_rollups')) ORDER BY table_name,conname;

-- 6. Six proposed functions, definitions and effective grants.
WITH expected(signature) AS (VALUES ('public.is_workspace_member(text)'),('public.is_workspace_admin(text)'),
 ('public.set_retention_updated_at()'),('public.prevent_retention_client_id_change()'),
 ('public.purge_expired_integration_webhook_payloads(integer)'),
 ('public.protect_published_automation_workflow_version()'))
SELECT e.signature,p.oid IS NOT NULL AS currently_exists,
 CASE WHEN p.oid IS NOT NULL THEN pg_get_functiondef(p.oid) END AS current_definition
FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(e.signature) ORDER BY e.signature;
SELECT p.oid::regprocedure AS function_name,p.prosecdef AS security_definer,p.proconfig AS function_settings,
 CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee) END AS grantee,
 x.privilege_type,x.is_grantable FROM pg_proc p
CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl,acldefault('f',p.proowner))) x
WHERE p.pronamespace='public'::regnamespace AND p.oid IN (
 to_regprocedure('public.is_workspace_member(text)'),to_regprocedure('public.is_workspace_admin(text)'),
 to_regprocedure('public.set_retention_updated_at()'),to_regprocedure('public.prevent_retention_client_id_change()'),
 to_regprocedure('public.purge_expired_integration_webhook_payloads(integer)'),
 to_regprocedure('public.protect_published_automation_workflow_version()'))
ORDER BY function_name,grantee,x.privilege_type;

-- Expected ACLs: membership helpers are callable by authenticated/service_role;
-- maintenance/trigger functions are executable by service_role only.
WITH expected(signature,grantee,privilege_type) AS (VALUES
 ('public.is_workspace_member(text)','authenticated','EXECUTE'),
 ('public.is_workspace_member(text)','service_role','EXECUTE'),
 ('public.is_workspace_admin(text)','authenticated','EXECUTE'),
 ('public.is_workspace_admin(text)','service_role','EXECUTE'),
 ('public.set_retention_updated_at()','service_role','EXECUTE'),
 ('public.prevent_retention_client_id_change()','service_role','EXECUTE'),
 ('public.purge_expired_integration_webhook_payloads(integer)','service_role','EXECUTE'),
 ('public.protect_published_automation_workflow_version()','service_role','EXECUTE')
), actual AS (
 SELECT p.oid,
  CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee) END AS grantee,
  x.privilege_type
 FROM pg_proc p
 CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl,acldefault('f',p.proowner))) x
 WHERE p.pronamespace='public'::regnamespace AND p.oid IN (
  to_regprocedure('public.is_workspace_member(text)'),to_regprocedure('public.is_workspace_admin(text)'),
  to_regprocedure('public.set_retention_updated_at()'),to_regprocedure('public.prevent_retention_client_id_change()'),
  to_regprocedure('public.purge_expired_integration_webhook_payloads(integer)'),
  to_regprocedure('public.protect_published_automation_workflow_version()'))
  AND (x.grantee=0 OR pg_get_userbyid(x.grantee) IN ('anon','authenticated','service_role'))
)
SELECT 'missing' AS issue,e.signature,e.grantee,e.privilege_type FROM expected e
LEFT JOIN actual a ON a.oid=to_regprocedure(e.signature) AND a.grantee=e.grantee AND a.privilege_type=e.privilege_type
WHERE a.oid IS NULL
UNION ALL
SELECT 'unexpected',a.oid::regprocedure::text,a.grantee,a.privilege_type FROM actual a
LEFT JOIN expected e ON to_regprocedure(e.signature)=a.oid AND e.grantee=a.grantee AND e.privilege_type=a.privilege_type
WHERE e.signature IS NULL
ORDER BY 2,3,4;

-- 7. Existing production functions and privileges for comparison with the baseline audit.
WITH expected(signature) AS (VALUES
 ('public.claim_whatsapp_message_job(uuid, text, integer)'),
 ('public.complete_whatsapp_message_job(uuid, text, text, text, boolean)'),
 ('public.enqueue_whatsapp_message_job(text, text, text, text, text, integer)'),
 ('public.fail_whatsapp_message_job(uuid, text, text, text, boolean, integer)'),
 ('public.is_platform_lead_admin()'),('public.mark_whatsapp_job_queued(uuid)'),
 ('public.record_whatsapp_inbound_saved(uuid, text)'),('public.record_whatsapp_reply_sent(uuid, text, text, text)'))
SELECT e.signature,p.oid IS NOT NULL AS currently_exists,
 CASE WHEN p.oid IS NOT NULL THEN pg_get_functiondef(p.oid) END AS current_definition
FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(e.signature) ORDER BY e.signature;
SELECT p.oid::regprocedure AS function_name,
 CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee) END AS grantee,
 x.privilege_type,x.is_grantable FROM pg_proc p
CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl,acldefault('f',p.proowner))) x
WHERE p.pronamespace='public'::regnamespace AND p.proname IN
 ('claim_whatsapp_message_job','complete_whatsapp_message_job','enqueue_whatsapp_message_job',
  'fail_whatsapp_message_job','is_platform_lead_admin','mark_whatsapp_job_queued',
  'record_whatsapp_inbound_saved','record_whatsapp_reply_sent') ORDER BY function_name,grantee,x.privilege_type;

-- 8. Exact updated-at, immutable-client, and published-version trigger set (16 + 25 + 1 = 42).
WITH updated_at_tables(table_name) AS (VALUES
  ('integration_connections'),
  ('integration_credentials'),
  ('integration_webhooks'),
  ('integration_webhook_deliveries'),
  ('integration_sync_jobs'),
  ('customer_profiles'),
  ('customer_segments'),
  ('marketing_campaigns'),
  ('commerce_products'),
  ('commerce_product_variants'),
  ('commerce_checkouts'),
  ('commerce_orders'),
  ('automation_workflows'),
  ('automation_runs'),
  ('automation_dispatch_ledger'),
  ('analytics_daily_rollups')
), immutable_tables(table_name) AS (VALUES
  ('integration_connections'),
  ('integration_credentials'),
  ('integration_webhooks'),
  ('integration_webhook_deliveries'),
  ('integration_sync_jobs'),
  ('customer_profiles'),
  ('customer_identities'),
  ('customer_events'),
  ('customer_segments'),
  ('marketing_campaigns'),
  ('customer_consent_records'),
  ('commerce_products'),
  ('commerce_product_variants'),
  ('commerce_order_items'),
  ('commerce_refunds'),
  ('commerce_checkouts'),
  ('customer_segment_memberships'),
  ('marketing_attributions'),
  ('automation_workflow_versions'),
  ('commerce_orders'),
  ('automation_workflows'),
  ('automation_runs'),
  ('automation_dispatch_ledger'),
  ('automation_step_logs'),
  ('analytics_daily_rollups')
), expected(table_name,trigger_name,trigger_function) AS (
 SELECT table_name,'trg_'||table_name||'_updated_at','public.set_retention_updated_at()' FROM updated_at_tables
 UNION ALL SELECT table_name,'trg_'||table_name||'_immutable_client_id',
 'public.prevent_retention_client_id_change()' FROM immutable_tables
 UNION ALL SELECT 'automation_workflow_versions','trg_automation_workflow_versions_protect_published',
 'public.protect_published_automation_workflow_version()')
SELECT e.table_name,e.trigger_name,e.trigger_function AS expected_function,
 t.tgname IS NOT NULL AS currently_exists,t.tgenabled AS current_enabled_state,
 t.tgfoid::regprocedure AS current_function,
 CASE WHEN t.oid IS NOT NULL THEN pg_get_triggerdef(t.oid) END AS current_definition FROM expected e
LEFT JOIN pg_class c ON c.relnamespace='public'::regnamespace AND c.relname=e.table_name
LEFT JOIN pg_trigger t ON t.tgrelid=c.oid AND t.tgname=e.trigger_name AND NOT t.tgisinternal
ORDER BY e.table_name,e.trigger_name;
SELECT c.relname AS table_name,t.tgname,t.tgenabled,t.tgfoid::regprocedure AS trigger_function
FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE NOT t.tgisinternal
 AND c.relnamespace='public'::regnamespace AND c.relname IN ('integration_connections', 'integration_credentials', 'integration_webhooks', 'integration_sync_jobs', 'marketing_campaigns', 'customer_profiles', 'customer_identities', 'customer_events', 'integration_webhook_deliveries', 'customer_consent_records', 'customer_segments', 'customer_segment_memberships', 'commerce_orders', 'commerce_products', 'commerce_product_variants', 'commerce_order_items', 'commerce_refunds', 'commerce_checkouts', 'marketing_attributions', 'automation_workflows', 'automation_workflow_versions', 'automation_runs', 'automation_step_logs', 'automation_dispatch_ledger', 'analytics_daily_rollups')
ORDER BY c.relname,t.tgname;
SELECT c.relname AS table_name,t.tgname,t.tgenabled,t.tgfoid::regprocedure AS trigger_function
FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE NOT t.tgisinternal
 AND c.relnamespace='public'::regnamespace AND c.relname IN ('clients', 'business_users', 'client_settings', 'whatsapp_messages', 'customer_memory', 'whatsapp_message_jobs', 'demo_leads', 'platform_admins')
ORDER BY c.relname,t.tgname;

-- 9. Current proposed table/column grants and production baseline grants.
SELECT table_name,grantee,privilege_type,is_grantable FROM information_schema.table_privileges
WHERE table_schema='public' AND table_name IN ('integration_connections', 'integration_credentials', 'integration_webhooks', 'integration_sync_jobs', 'marketing_campaigns', 'customer_profiles', 'customer_identities', 'customer_events', 'integration_webhook_deliveries', 'customer_consent_records', 'customer_segments', 'customer_segment_memberships', 'commerce_orders', 'commerce_products', 'commerce_product_variants', 'commerce_order_items', 'commerce_refunds', 'commerce_checkouts', 'marketing_attributions', 'automation_workflows', 'automation_workflow_versions', 'automation_runs', 'automation_step_logs', 'automation_dispatch_ledger', 'analytics_daily_rollups')
ORDER BY table_name,grantee,privilege_type;
SELECT table_name,column_name,grantee,privilege_type,is_grantable FROM information_schema.column_privileges
WHERE table_schema='public' AND table_name IN ('integration_connections', 'integration_credentials', 'integration_webhooks', 'integration_sync_jobs', 'marketing_campaigns', 'customer_profiles', 'customer_identities', 'customer_events', 'integration_webhook_deliveries', 'customer_consent_records', 'customer_segments', 'customer_segment_memberships', 'commerce_orders', 'commerce_products', 'commerce_product_variants', 'commerce_order_items', 'commerce_refunds', 'commerce_checkouts', 'marketing_attributions', 'automation_workflows', 'automation_workflow_versions', 'automation_runs', 'automation_step_logs', 'automation_dispatch_ledger', 'analytics_daily_rollups')
ORDER BY table_name,grantee,column_name,privilege_type;
SELECT table_name,grantee,privilege_type,is_grantable FROM information_schema.table_privileges
WHERE table_schema='public' AND table_name IN ('clients', 'business_users', 'client_settings', 'whatsapp_messages', 'customer_memory', 'whatsapp_message_jobs', 'demo_leads', 'platform_admins')
ORDER BY table_name,grantee,privilege_type;
SELECT table_name,column_name,grantee,privilege_type,is_grantable FROM information_schema.column_privileges
WHERE table_schema='public' AND table_name IN ('clients', 'business_users', 'client_settings', 'whatsapp_messages', 'customer_memory', 'whatsapp_message_jobs', 'demo_leads', 'platform_admins')
ORDER BY table_name,grantee,column_name,privilege_type;

-- 10. Existing production RLS policies: compare expected names with actual; inspect full expressions.
WITH expected(table_name,policy_name) AS (VALUES
  ('business_users', 'Users can view their own business memberships'),
  ('client_settings', 'business_users_insert_own_settings'),
  ('client_settings', 'business_users_select_own_settings'),
  ('client_settings', 'business_users_update_own_settings'),
  ('clients', 'business_users_select_own_client'),
  ('clients', 'business_users_update_own_client'),
  ('customer_memory', 'business_users_select_own_memory'),
  ('demo_leads', 'demo_leads_select_platform_admin'),
  ('demo_leads', 'demo_leads_update_platform_admin'),
  ('whatsapp_messages', 'business_users_select_own_messages')
), actual AS (SELECT tablename,policyname FROM pg_policies WHERE schemaname='public'
 AND tablename IN ('clients', 'business_users', 'client_settings', 'whatsapp_messages', 'customer_memory', 'whatsapp_message_jobs', 'demo_leads', 'platform_admins'))
SELECT 'missing' AS issue,e.table_name,e.policy_name FROM expected e
LEFT JOIN actual a ON a.tablename=e.table_name AND a.policyname=e.policy_name WHERE a.policyname IS NULL
UNION ALL SELECT 'unexpected',a.tablename,a.policyname FROM actual a
LEFT JOIN expected e ON e.table_name=a.tablename AND e.policy_name=a.policyname WHERE e.policy_name IS NULL
ORDER BY 2,3;
SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_policies
WHERE schemaname='public' AND tablename IN ('clients', 'business_users', 'client_settings', 'whatsapp_messages', 'customer_memory', 'whatsapp_message_jobs', 'demo_leads', 'platform_admins')
ORDER BY tablename,policyname;
