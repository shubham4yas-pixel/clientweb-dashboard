# ClientWeb Dashboard

Multi-tenant WhatsApp AI assistant SaaS dashboard built with Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth, and Supabase PostgreSQL.

## Stack

- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **Auth & Database:** Supabase Auth + PostgreSQL (`@supabase/ssr`, `@supabase/supabase-js`)
- **Icons:** Lucide React
- **Deployment Target:** Vercel

## Features

- **Authentication & Multi-Tenancy:** Supabase Auth cookie-based SSR sessions via `src/proxy.ts` and `business_users` membership resolution. Every query is restricted to the authenticated user's authorized `client_id` and enforces existing PostgreSQL RLS policies.
- **Overview:** Conversation count, customer count, inbound/outbound message counts, WhatsApp configuration status, AI assistant status, and recent threads.
- **Conversations:** Read-only WhatsApp-style split inbox reading `whatsapp_messages` enriched with `customer_memory`.
- **Customers:** Distinct WhatsApp contacts derived from `whatsapp_messages` with parsed customer names, saved preferences, memory inspection dialog, and interaction timestamps.
- **AI Assistant:** View and edit `clients.ai_instructions` and `client_settings` (`business_type`, `response_scope`, `fallback_message`).
- **WhatsApp:** Displays `whatsapp_phone_number_id`, connection status, secret-isolation guidelines, and Meta Cloud API setup instructions.
- **Knowledge Base:** v1 foundation UI for FAQs, Website Information, PDF Documents, and Product & Service Info (backend storage/ingestion marked as not yet connected).
- **Business & Account Settings:** Edit business name, inspect workspace feature flags and memberships, switch authorized businesses, and update account password via Supabase Auth.

## Environment Variables

Create `.env.local` from `.env.example`:

```bash
cp .env.example .env.local
```

Required variables:

- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase public anon/publishable key

Never expose `SUPABASE_SERVICE_ROLE_KEY` or Meta access tokens in the dashboard.

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## GitHub & Vercel Deployment

1. Push this directory to `https://github.com/shubham4yas-pixel/clientweb-dashboard`.
2. Import the repository in Vercel.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under **Project Settings → Environment Variables**.
4. In Supabase Auth **URL Configuration**, add your production Vercel domain (`/auth/callback`) to **Redirect URLs**.
