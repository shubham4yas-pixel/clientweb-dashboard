# ClientWeb Assisted Pilot Onboarding Guide

This guide outlines the repeatable 7-step onboarding workflow for a new commercial pilot business using the existing Supabase schema, Cloudflare Worker, and ClientWeb dashboard.

---

## Step 1: Create the Business Workspace & Owner Membership

1. Have the pilot owner sign up (or create their user in **Supabase → Authentication → Users**) and note their Auth UUID (`<AUTH_USER_UUID>`).
2. Choose a unique workspace slug for `<CLIENT_ID>` (for example `pilot_acme_01`) and obtain their Meta **WhatsApp Phone Number ID** (`<WA_PHONE_NUMBER_ID>`).
3. Run the following SQL in **Supabase SQL Editor** (do not commit credentials or IDs):

```sql
INSERT INTO public.clients (id, business_name, whatsapp_phone_number_id)
VALUES ('<CLIENT_ID>', '<Business Display Name>', '<WA_PHONE_NUMBER_ID>');

INSERT INTO public.client_settings (client_id, business_type, response_scope, fallback_message)
VALUES (
  '<CLIENT_ID>',
  '<Business Category>',
  'Answer questions about business hours, offerings, pricing, and policies using provided knowledge. Escalate refunds, custom orders, or billing issues to a human teammate.',
  'Thanks for reaching out! Let me connect you with a team member who can help shortly.'
);

INSERT INTO public.business_users (user_id, client_id, role)
VALUES ('<AUTH_USER_UUID>', '<CLIENT_ID>', 'owner');
```

4. *(Optional)* To add read-only team members, create their Auth user and insert a `business_users` row with `role = 'staff'`.

---

## Step 2: Configure Business Type & AI Instructions

1. Sign in to `https://clientweb.inertiva.shop` as the pilot owner.
2. Open **AI Assistant** (`/ai-assistant`).
3. Verify/update:
   - **Business type** (e.g., `Clinic / Healthcare`, `E-commerce & Retail`).
   - **Core business instructions** (persona, tone, greeting, escalation rules).
   - **Response scope** (topics allowed vs. topics requiring escalation).
   - **Fallback handoff message** (checked in the live WhatsApp preview card).
4. Click **Save Settings** and confirm the notification bell / Assistant Summary status updates to **Active**.

---

## Step 3: Add FAQs, Business Details & Offerings

1. Open **Knowledge Base** (`/knowledge-base`).
2. Complete the live-synced tabs:
   - **FAQs:** Add the top 10–15 real customer questions and exact approved answers.
   - **Business Info:** Fill in **Operating hours**, **Support contact / website**, **Location / service area**, and **Operating policies**.
   - **Products & Services:** Add items, exact prices/tiers, and availability notes.
3. Confirm the combined character counter stays under **10,000 characters** and click **Save Knowledge Base**.
4. *(Note)* **Website Sources** and **PDF Documents** are clearly marked **Coming soon** and must not be promised to pilot customers.

---

## Step 4: Connect the WhatsApp Number & Webhook

1. Open **WhatsApp** (`/whatsapp`) in the pilot workspace and verify:
   - **Connection Status** shows **Active / Connected**.
   - **WhatsApp Phone Number ID** matches the Meta WhatsApp Manager line ID.
2. In **Meta for Developers → WhatsApp → Configuration**, ensure the webhook callback URL points to the production Cloudflare Worker with the `messages` field subscribed, and confirm permanent System User access tokens and App Secret remain strictly inside Cloudflare Worker secrets.

---

## Step 5: Test Inbound & Outbound Messages

1. From an external WhatsApp phone, send 3 test messages to the pilot business number:
   - A greeting + question covered by an FAQ (verify accurate answer).
   - A product/pricing inquiry (verify exact match with Knowledge Base, no invented pricing).
   - An out-of-scope inquiry (verify response boundary / fallback handoff message).
2. Confirm replies arrive promptly on WhatsApp.

---

## Step 6: Verify Customer Memory & Tenant Isolation

1. Open **Conversations** (`/conversations`) and confirm the test thread appears chronologically with inbound and AI assistant bubbles.
2. Send a follow-up message referencing a preference (e.g., preferred branch or item), then open **Customers** (`/customers`) and inspect the **Profile** slide-over drawer to verify saved memory/preferences.
3. Verify isolation using a second workspace/account:
   - Sign in as a user belonging only to Business A and confirm Business B's threads, customers, FAQs, and settings are never accessible in the dashboard or via direct Supabase PostgREST queries.

---

## Step 7: Final Pilot Sign-Off Checklist

- [ ] **Overview** displays accurate message counts and only the pilot business's recent threads.
- [ ] **Conversations** & **Customers** show only the pilot business's WhatsApp records.
- [ ] **Knowledge Base** FAQs, Business Info, and Products save and appear in AI replies.
- [ ] **Staff account** (if provisioned) shows read-only notices and cannot modify Business Settings, AI Assistant, or Knowledge Base.
- [ ] **Account Settings** Light / Dark / Automatic theme persistence and Sign Out verified.
