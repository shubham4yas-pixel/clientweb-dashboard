# ClientWeb Project Status

**Repository:** `https://github.com/shubham4yas-pixel/clientweb-dashboard`  
**Production URL:** `https://clientweb.inertiva.shop`  
**Vercel Project:** `clientweb-dashboard`  
**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Supabase Auth & PostgreSQL, Cloudflare Worker, Lucide Icons

---

## Completed Milestones

### 1. Multi-Tenant Dashboard Foundation (v1)
- Authenticated App Router dashboard (`/overview`, `/conversations`, `/customers`, `/knowledge-base`, `/ai-assistant`, `/whatsapp`, `/business-settings`, `/account-settings`, `/login`, `/auth/callback`, `/auth/error`).
- Read-only WhatsApp conversation inbox and customer directory derived from `whatsapp_messages` and `customer_memory`.
- Owner/admin editing for business name (`clients.business_name`), assistant instructions (`clients.ai_instructions`), and assistant settings (`client_settings`).

### 2. Multi-Tenant Security Hardening & Verification
- Server-side `business_users` membership verification inside `src/lib/auth/workspace.ts`, `src/lib/data/dashboard.ts`, and all Server Actions (`src/app/actions/{workspace,business,assistant,knowledge-base}.ts`).
- Role-based write restrictions (`owner` / `admin` vs read-only `staff`) aligned with PostgreSQL RLS policies and column-level privileges.
- Production HTTPS validation for `NEXT_PUBLIC_SUPABASE_URL`, server-side masking of fellow team member `user_id` UUIDs (`BusinessMemberSummary`), workspace cookie clearing on sign-in/callback/sign-out, and sanitized route error boundary (`src/app/(dashboard)/error.tsx`).

### 3. UI/UX Redesign (Deployed on `clientweb.inertiva.shop` at `9648f08`)
- ReSchools-inspired royal navy, electric blue, and indigo gradient system with Light, Dark, and Automatic (OS) theme modes and zero-FOUC `<head>` initialization.
- Personalized top-right profile menu (`displayName`, full email, active workspace + role badge, Account Settings, Business Settings, Theme selector, Sign Out).
- Lightweight CSS animations (`prefers-reduced-motion` compliant), slide-over Customer Profile Drawer, and humanized UI copy.

### 4. Pilot Readiness & Functional Knowledge Base
- Implemented persistent, workspace-isolated **Knowledge Base** (`src/lib/knowledge-base.ts`, `src/app/actions/knowledge-base.ts`, `/knowledge-base`) supporting **FAQs**, **Business Info** (hours, contact, location, policies), and **Products & Services** synced directly into `clients.ai_instructions` with zero database schema changes and `owner`/`admin` role enforcement.
- Updated `updateAiAssistantAction` to preserve Knowledge Base entries when editing core instructions and revalidate top-bar layout status immediately.
- Added [`docs/PILOT_ONBOARDING.md`](docs/PILOT_ONBOARDING.md) covering the 7-step assisted onboarding workflow.

### 5. Cloudflare Queue & Durable Worker Reliability Implementation *(Prepared Locally, Pending Live Cutover)*
- Implemented durable queue-backed WhatsApp webhook & consumer processing in [`docs/cloudflare-worker-audit/worker-queue.js`](docs/cloudflare-worker-audit/worker-queue.js) while keeping original [`worker.js`](docs/cloudflare-worker-audit/worker.js) and [`worker-backup.js`](docs/cloudflare-worker-audit/worker-backup.js) unchanged.
- Authored idempotent PostgreSQL migration & atomic job-claiming RPCs (`SELECT ... FOR UPDATE SKIP LOCKED`, bounded 90s leases, replay prevention, fenced completion/failure transitions) in [`docs/cloudflare-worker-audit/migrations/001_queue_job_claiming.sql`](docs/cloudflare-worker-audit/migrations/001_queue_job_claiming.sql) for manual Supabase execution.
- Added Wrangler configuration ([`docs/cloudflare-worker-audit/wrangler.toml`](docs/cloudflare-worker-audit/wrangler.toml)), operator setup/replay guide ([`docs/cloudflare-worker-audit/QUEUE_SETUP.md`](docs/cloudflare-worker-audit/QUEUE_SETUP.md)), and automated Worker verification suite ([`docs/cloudflare-worker-audit/worker-queue.test.mjs`](docs/cloudflare-worker-audit/worker-queue.test.mjs), `17/17` mocked integration tests passing).

---

## Current Blockers & Known Scalability Limits (Before Broad Launch)

1. **Pending Live Cloudflare Worker Cutover & Diff Check:** `worker-queue.js` was built from the locally extracted `worker.js` copy rather than downloaded directly from active Cloudflare deployment `867062d4`. Operators must run [`001_queue_job_claiming.sql`](docs/cloudflare-worker-audit/migrations/001_queue_job_claiming.sql) in Supabase, create `clientweb-message-dlq`, diff against Cloudflare version `867062d4`, deploy `worker-queue.js`, and connect the `clientweb-message-queue` consumer in order (see [`QUEUE_SETUP.md`](docs/cloudflare-worker-audit/QUEUE_SETUP.md)).
2. **Manual Onboarding Provisioning:** Creating new `clients` rows, `business_users` links, and Meta webhook routing is currently an operator-assisted SQL/Meta workflow (self-service signup/billing is Priority 5).
3. **50,000-Message Dashboard Query Cap:** `src/lib/data/dashboard.ts` paginates up to `50,000` messages in Node.js for Overview counts and Customer grouping; sufficient for early pilots, but high-volume tenants will require SQL aggregation RPCs and composite indexes on `(client_id, created_at DESC)`.
4. **Unconnected KB Channels:** **Website Sources** crawling and **PDF Document** ingestion remain honest v1 previews (not functional).

---

## Production Roadmap

### Priority 1: AI Intelligence and Memory *(Next Milestone)*
- Audit the deployed Cloudflare Worker (`whatsapp-ai-agent`) for `whatsapp_phone_number_id` tenant lookup, signature verification, idempotency, Groq timeouts, and prompt grounding against `clients.ai_instructions` + `client_settings`.
- Improve conversation history windowing, customer memory accuracy, and hallucination prevention across multiple businesses.

### Priority 2: Business-Specific Customisation
- Dedicated structured Knowledge Base / FAQ tables (if exceeding the 10,000-character combined prompt budget), category templates, and richer business profiles.

### Priority 3: Autonomous Tools
- Lead capture, appointment/booking requests, CRM updates, and customer follow-ups/reminders.

### Priority 4: WhatsApp Production Compliance
- Production token lifecycle management, approved message templates, opt-in compliance, retry/delivery monitoring, and production number onboarding.

### Priority 5: SaaS Client Management
- Self-service business registration, automated WhatsApp onboarding, workspace administration, and subscription billing/usage limits.

### Priority 6: Testing, Security and Launch
- End-to-end automated multi-tenant isolation tests, load testing, monitoring/backups, privacy docs, and launch prep.
