# ClientWeb Cloudflare Queue & Reliability Setup Guide

> **Source Limitation Notice**  
> [worker-queue.js](worker-queue.js) was built from the local copy [worker.js](worker.js) extracted on `2026-12-16` ([worker-backup.js](worker-backup.js) remains untouched). Because live Cloudflare Workers API/dashboard download was not executed in this workspace, **do not assume [worker.js](worker.js) is byte-for-byte identical to Cloudflare active version `867062d4`**. Diff the deployed Cloudflare Worker source against [worker.js](worker.js) in the Cloudflare Dashboard before deploying [worker-queue.js](worker-queue.js).

---

## 1. Architecture Overview

```text
Meta WhatsApp Cloud API Webhook
  │
  ▼  POST / (HMAC X-Hub-Signature-256 + 256 KB limit)
Cloudflare Worker fetch()  [fancy-scene-bd4d]
  ├── Resolve client exclusively from metadata.phone_number_id (ignores spoofed client_id)
  ├── RPC: public.enqueue_whatsapp_message_job(...) -> inserts durable row in whatsapp_message_jobs
  ├── Send compact job reference to Cloudflare Queue (MESSAGE_QUEUE -> clientweb-message-queue)
  ├── Best-effort RPC: public.mark_whatsapp_job_queued(job_id)
  └── Return HTTP 200 EVENT_RECEIVED (or HTTP 503 Retry-After on DB/queue failure so Meta retries)
  │
  ▼  Cloudflare Queue delivery (batch <= 10, max_retries = 5, max_concurrency = 5)
Cloudflare Worker queue(batch, env)
  ├── Validate queue message schema
  ├── RPC: public.claim_whatsapp_message_job(job_id, worker_id, 90s)
  │     └── SELECT ... FOR UPDATE SKIP LOCKED + bounded lease + retry_count guard
  ├── Verify client_id & phone_number_id still match in public.clients
  ├── Save inbound message (on_conflict=wa_message_id) + mark inbound_message_saved
  ├── Recover safely if reply_status = 'sent' (skip duplicate WhatsApp send)
  ├── Load client_settings + fetch/update customer_memory (timeout-guarded)
  ├── Generate reply (memory answer OR Groq openai/gpt-oss-120b, 18s timeout)
  ├── Send outbound WhatsApp reply (Graph API v27.0, 10s timeout)
  ├── RPC: public.record_whatsapp_reply_sent(...) immediately after Meta 200
  ├── Save assistant message + RPC: public.complete_whatsapp_message_job(...)
  └── ack() on completion/duplicate, retry({ delaySeconds }) with Retry-After/backoff,
      or dead_letter -> MESSAGE_DLQ / clientweb-message-dlq on exhaustion/permanent error
```

---

## 2. Configuration Reference (`wrangler.toml`)

See [wrangler.toml](wrangler.toml) for the full configuration targeting Worker `fancy-scene-bd4d`.

| Setting | Value | Purpose |
| --- | --- | --- |
| Producer Binding | `MESSAGE_QUEUE` → `clientweb-message-queue` | Enqueue durable job references after DB persistence |
| Optional DLQ Producer | `MESSAGE_DLQ` → `clientweb-message-dlq` | Immediately dead-letter non-retryable permanent errors |
| Consumer Queue | `clientweb-message-queue` | Pull batches into `queue(batch, env)` |
| Dead-Letter Queue | `clientweb-message-dlq` | Receives exhausted messages (`max_retries = 5`) |
| `max_batch_size` | `10` | Limits batch work per Worker invocation |
| `max_batch_timeout` | `5` seconds | Low latency even at low message volume |
| `max_retries` | `5` | Matches `QUEUE_MAX_RETRIES` and `whatsapp_message_jobs.max_retries` |
| `max_concurrency` | `5` | Bounds concurrent downstream load on Supabase/Groq/Meta |
| Lease Duration | `90` seconds (`JOB_LEASE_SECONDS`) | Exceeds worst-case single-job timeout budget (~50s) with safety margin |

### Non-Secret Environment Variables (`[vars]`)
- `QUEUE_MAX_RETRIES = "5"`
- `JOB_LEASE_SECONDS = "90"`
- `SUPABASE_TIMEOUT_MS = "8000"`
- `GROQ_MEMORY_TIMEOUT_MS = "6000"`
- `GROQ_REPLY_TIMEOUT_MS = "18000"`
- `META_TIMEOUT_MS = "10000"`
- `MONITOR_WINDOW_MINUTES = "15"`
- `FAILURE_ALERT_THRESHOLD = "3"`

### Scheduled Monitoring Trigger (`[triggers]`)
- `crons = ["*/15 * * * *"]` invokes `scheduled()` every 15 minutes to emit non-PII operational alert digests on DLQ arrivals, repeated WhatsApp job failures, or failed demo email notifications.

### Required Cloudflare Worker Secrets (Names Only)
Verify all six exist in Cloudflare Worker **Settings → Variables and Secrets** (never store in `wrangler.toml`, Git, or Next.js frontend env):
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` *(Supabase `service_role` / `sb_secret_...` key — Worker only)*
- `META_APP_SECRET`
- `WHATSAPP_VERIFY_TOKEN`
- `WHATSAPP_ACCESS_TOKEN`
- `GROQ_API_KEY`

### Optional Alerting Secrets (Names Only)
Configure at least one channel via Cloudflare Worker Secrets before relying on external alerts:
- `OPS_ALERT_WEBHOOK_URL` *(e.g., Slack or Discord incoming webhook URL)*
- `RESEND_API_KEY` + `OPS_ALERT_EMAIL` *(+ optional verified `RESEND_FROM_EMAIL`)*

---

## 3. Manual Setup Order (Do Not Connect Consumer Prematurely)

1. **Run SQL Migration in Supabase SQL Editor**
   - Review [001_queue_job_claiming.sql](migrations/001_queue_job_claiming.sql) and execute it manually in Supabase.
   - Verify all 7 RPCs (`enqueue_whatsapp_message_job`, `mark_whatsapp_job_queued`, `claim_whatsapp_message_job`, `record_whatsapp_inbound_saved`, `record_whatsapp_reply_sent`, `complete_whatsapp_message_job`, `fail_whatsapp_message_job`) exist and have `EXECUTE` granted only to `service_role` (revoked from `PUBLIC`, `anon`, `authenticated`).
   - Verify `public.whatsapp_message_jobs` still has RLS enabled with no `anon` or `authenticated` grants.

2. **Create Dead-Letter Queue in Cloudflare**
   - In Cloudflare Dashboard → **Queues**, create `clientweb-message-dlq`.

3. **Verify Worker Source Diff & Bindings**
   - Compare Cloudflare deployed version `867062d4` with [worker.js](worker.js).
   - Confirm `MESSAGE_QUEUE` (`clientweb-message-queue`) producer binding is attached to `fancy-scene-bd4d`.
   - Attach `MESSAGE_DLQ` (`clientweb-message-dlq`) producer binding if desired for immediate permanent dead-lettering.
   - Set `[vars]` values listed above.

4. **Upload Worker Code (Keep Consumer Disconnected First)**
   - Deploy `worker-queue.js` or test in a preview/canary version first.
   - Verify Meta webhook `GET` challenge and a test `POST` webhook confirm durable insertion into `public.whatsapp_message_jobs` (`status = 'pending'`) and `queue_dispatched_at IS NOT NULL`.

5. **Connect Queue Consumer**
   - Attach `clientweb-message-queue` as a Queue Consumer on `fancy-scene-bd4d` with:
     - `max_batch_size = 10`
     - `max_batch_timeout = 5`
     - `max_retries = 5`
     - `max_concurrency = 5`
     - `dead_letter_queue = "clientweb-message-dlq"`
   - Send a live WhatsApp test message and verify the job transitions `pending → processing → completed` and appears in the ClientWeb dashboard.

6. **Rollback Path**
   - Keep [worker-backup.js](worker-backup.js) / Cloudflare version `867062d4` available for instant rollback in the Cloudflare Deployments panel if needed.

---

## 4. Idempotency Strategy & Known Limitations

- **Inbound Deduplication:** `wa_message_id` has a unique index on both `public.whatsapp_message_jobs` and `public.whatsapp_messages`. Duplicate Meta webhooks reuse the existing job record and avoid duplicate `whatsapp_messages` inserts.
- **Exclusive Execution:** `public.claim_whatsapp_message_job` uses `SELECT ... FOR UPDATE SKIP LOCKED` inside PostgreSQL plus a bounded 90-second lease (`locked_by`, `lease_expires_at`). Two queue consumers cannot claim the same job simultaneously, and `completed` jobs can never be reprocessed.
- **Outbound Partial-Failure Window (Important Limitation):** Meta WhatsApp Cloud API does not provide distributed two-phase commit across Graph API and PostgreSQL. Consequently, **true exactly-once WhatsApp delivery cannot be guaranteed**: if WhatsApp accepts the reply (`200 OK`) and the Worker crashes or loses network connectivity *before* `record_whatsapp_reply_sent` / `complete_whatsapp_message_job` commits, an expired lease retry could send the reply again. Recording `reply_status = 'sent'` immediately after `sendWhatsAppText` (and checking `reply_status === 'sent'` on retry before calling WhatsApp again) narrows this window to the smallest practical millisecond boundary.
- **Alert Deduplication Across Isolates (Known Limitation):** `runMonitoringSweep` aligns each 15-minute query to disjoint `[sinceIso, untilIso)` time buckets so individual `whatsapp_message_jobs` and `demo_leads` failures do not double-trigger at window boundaries. However, the 60-minute `monitoringAlertCache` fingerprint cooldown is stored in Worker isolate memory and is therefore **best-effort across Cloudflare Worker isolates**—if Cloudflare recycles isolates between cron invocations during a prolonged outage (such as sustained Supabase unavailability) or a failed row is re-updated in a later window, duplicate alerts can still be emitted unless backed by an external KV/database state store.

---

## 5. Inspecting and Replaying Failed / Dead-Lettered Jobs

### Inspect failed or dead-lettered jobs in Supabase
```sql
SELECT
  id,
  client_id,
  phone_number_id,
  wa_message_id,
  status,
  reply_status,
  retry_count,
  max_retries,
  last_error_code,
  last_error,
  dead_lettered_at,
  updated_at
FROM public.whatsapp_message_jobs
WHERE status IN ('failed', 'dead_letter')
ORDER BY updated_at DESC
LIMIT 50;
```

### Safely reset a specific dead-lettered job for replay
Only reset jobs where `reply_status <> 'sent'` (or inspect first so customers are not double-messaged):
```sql
UPDATE public.whatsapp_message_jobs
SET
  status = 'pending',
  retry_count = 0,
  locked_by = NULL,
  locked_at = NULL,
  lease_expires_at = NULL,
  next_retry_at = NULL,
  dead_lettered_at = NULL,
  last_error = NULL,
  last_error_code = NULL,
  updated_at = now()
WHERE id = '<JOB_UUID>'
  AND status = 'dead_letter'
  AND reply_status <> 'sent';
```
After resetting in SQL, push the corresponding message envelope `{ "version": 1, "jobId": "<JOB_UUID>", "clientId": "...", "phoneNumberId": "...", "waId": "...", "waMessageId": "..." }` to `clientweb-message-queue` (or consume/inspect messages from `clientweb-message-dlq` in Cloudflare Dashboard).
