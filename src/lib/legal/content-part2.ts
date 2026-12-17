import type { LegalDocumentDefinition } from "./types";

const LAST_UPDATED = "December 17, 2026";

export const COOKIES_DOC: LegalDocumentDefinition = {
  slug: "cookies",
  href: "/cookies",
  title: "Cookie Policy",
  shortTitle: "Cookies",
  eyebrow: "Cookies & Browser Storage",
  subtitle:
    "Clear disclosure of the strictly essential cookies and local browser storage actually used by ClientWeb. No advertising or analytics trackers are present.",
  seoDescription:
    "ClientWeb Cookie Policy explaining essential Supabase authentication cookies, workspace selection cookies, and local theme preference storage.",
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      id: "summary-no-tracking",
      title: "1. What ClientWeb Uses (and Does Not Use)",
      paragraphs: [
        "This Cookie Policy explains how ClientWeb (https://clientweb.inertiva.shop) uses browser cookies and local storage technologies. We audited our live web application to ensure this disclosure reflects actual technical behavior.",
        "ClientWeb does NOT currently use third-party analytics cookies, advertising cookies, cross-site behavioral tracking pixels, or marketing retargeting scripts. Typography fonts are self-hosted directly with the application rather than fetched from external tracking CDNs.",
      ],
      callout: {
        tone: "info",
        title: "Strictly Essential Technologies Only",
        text: "Today, ClientWeb relies exclusively on strictly essential authentication/workspace cookies (for signed-in business dashboard users) and a functional localStorage preference key (for Light, Dark, or Automatic theme rendering).",
      },
    },
    {
      id: "essential-cookies-table",
      title: "2. Essential Authentication and Workspace Cookies",
      paragraphs: [
        "Public visitors browsing the marketing homepage, contact page, or legal documentation pages do not receive authentication or workspace cookies unless they sign in at /login.",
      ],
      table: {
        caption: "Cookies and local browser storage verified in the ClientWeb codebase",
        headers: ["Name / Identifier", "Storage Type", "Purpose", "Duration / Scope"],
        rows: [
          [
            "Supabase Auth cookies (e.g. sb-*-auth-token)",
            "Strictly Essential Cookie (First-party)",
            "Stores and refreshes encrypted Supabase Auth session tokens so signed-in users can securely access private dashboard routes.",
            "Session / managed by Supabase Auth refresh lifecycle; cleared on sign-out.",
          ],
          [
            "clientweb_active_business",
            "Strictly Essential Cookie (HttpOnly, SameSite=Lax, Secure in production)",
            "Remembers which authorized business workspace an authenticated user is currently viewing. Always re-verified server-side against business_users.",
            "Up to 30 days while signed in; cleared on sign-in, auth callback, unauthenticated access, and sign-out.",
          ],
          [
            "clientweb_theme",
            "Functional Browser Storage (localStorage)",
            "Stores the user's display theme preference (\"light\", \"dark\", or \"system\") locally to prevent wrong-theme flash during page load. Not transmitted for tracking.",
            "Persistent in browser localStorage until cleared by the user.",
          ],
        ],
      },
    },
    {
      id: "analytics-and-optional-cookies",
      title: "3. Optional Analytics and Marketing Technologies",
      paragraphs: [
        "ClientWeb has not enabled Google Analytics, Meta Pixel, PostHog, Mixpanel, or any optional third-party analytics or advertising cookies.",
        "If ClientWeb introduces optional product analytics or non-essential cookies in the future, we will update this Cookie Policy before activation and provide appropriate notice and consent choices required by applicable law.",
      ],
    },
    {
      id: "managing-cookies",
      title: "4. Managing Browser Cookies and Local Storage",
      paragraphs: [
        "Because ClientWeb currently uses only strictly essential cookies required for secure authentication and multi-tenant workspace routing, disabling cookies in your browser settings will prevent you from signing into the ClientWeb business dashboard, though public marketing and legal pages remain accessible.",
        "You can clear cookies or browser localStorage at any time through your browser's privacy and site-data settings. Signing out from the dashboard immediately clears your active session and workspace cookies.",
      ],
    },
    {
      id: "cookie-questions",
      title: "5. Questions and Updates",
      paragraphs: [
        "For questions about cookies or data privacy on ClientWeb, please review our Privacy Policy (/privacy) or contact us via https://clientweb.inertiva.shop/contact.",
      ],
    },
  ],
};

export const DPA_DOC: LegalDocumentDefinition = {
  slug: "dpa",
  href: "/dpa",
  title: "Data Processing Addendum",
  shortTitle: "DPA",
  eyebrow: "Controller-to-Processor Terms",
  subtitle:
    "Contractual data processing terms governing how ClientWeb processes end-customer WhatsApp conversations and workspace personal data on behalf of Business Customers.",
  seoDescription:
    "ClientWeb Data Processing Addendum (DPA) defining controller and processor roles, security measures, subprocessor authorization, breach notice, and deletion terms.",
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      id: "dpa-scope-and-roles",
      title: "1. Scope and Controller / Processor Roles",
      paragraphs: [
        "This Data Processing Addendum (\"DPA\") supplements the ClientWeb Terms & Conditions (/terms) or executed commercial agreement between the Business Customer (\"Customer\", \"Controller\", or \"Data Fiduciary\") and ClientWeb (\"Processor\" or \"Data Processor\").",
        "With respect to Customer Personal Data processed through a connected business workspace and WhatsApp Phone Number ID, Customer acts as the Data Controller / Data Fiduciary and ClientWeb acts solely as a Data Processor processing such data on Customer's behalf.",
      ],
      callout: {
        tone: "info",
        title: "Regulatory Alignment & Review Notice",
        text: "This operational DPA is structured around EU/UK GDPR Article 28 processor clauses and India's Digital Personal Data Protection Act, 2023 / DPDP Rules, 2025. Customers requiring a countersigned entity-specific DPA or EU/UK Standard Contractual Clauses should contact us via /contact.",
      },
    },
    {
      id: "processing-details",
      title: "2. Details and Duration of Processing",
      paragraphs: [
        "The subject matter, nature, purposes, categories of data subjects, and categories of Customer Personal Data processed under this DPA are summarized below:",
      ],
      table: {
        caption: "Summary of Processing Operations",
        headers: ["Element", "Details"],
        rows: [
          [
            "Subject Matter",
            "Provision of the ClientWeb multi-tenant customer communication and WhatsApp AI automation workspace.",
          ],
          [
            "Duration of Processing",
            "For the active duration of Customer's workspace access plus the transition period until return or deletion per Section 9.",
          ],
          [
            "Nature & Purpose",
            "Receiving WhatsApp webhook events, queuing and deduplicating jobs, generating AI replies using Customer's instructions/Knowledge Base, storing conversation logs and customer preferences, and displaying records in the authorized workspace.",
          ],
          [
            "Categories of Data Subjects",
            "Customer's end customers/contacts communicating via WhatsApp, and Customer's authorized workspace users (owners, admins, staff).",
          ],
          [
            "Categories of Personal Data",
            "WhatsApp phone numbers (wa_id), WhatsApp message IDs, inbound/outbound message content, non-sensitive communication preferences/memory summaries, and authorized staff emails/IDs. Customer agrees not to solicit special-category, health, financial card, or government ID data.",
          ],
        ],
      },
    },
    {
      id: "documented-instructions",
      title: "3. Processing on Documented Instructions",
      paragraphs: [
        "ClientWeb shall process Customer Personal Data solely on documented instructions from Customer—including Customer's workspace provisioning, connected Phone Number ID routing, Business Instructions, Knowledge Base entries, and support requests—unless required otherwise by applicable law.",
        "ClientWeb will not sell Customer Personal Data, combine it across unrelated tenant workspaces, or process it for independent marketing purposes. ClientWeb will promptly inform Customer if, in ClientWeb's opinion, an instruction appears to infringe applicable data protection law.",
      ],
    },
    {
      id: "confidentiality",
      title: "4. Confidentiality",
      paragraphs: [
        "ClientWeb ensures that personnel and automated administrative access authorized to process Customer Personal Data are subject to strict confidentiality obligations and access is restricted on a need-to-know basis.",
      ],
    },
    {
      id: "security-measures",
      title: "5. Technical and Organizational Security Measures",
      paragraphs: [
        "ClientWeb implements and maintains technical and organizational safeguards appropriate to the risk of processing, including:",
      ],
      bullets: [
        {
          label: "Multi-tenant logical isolation:",
          text: "PostgreSQL Row-Level Security (RLS), verified business_users memberships, server-side workspace validation, and strict Phone Number ID tenant binding during webhook ingestion and queue job claiming.",
        },
        {
          label: "Webhook authentication & secret isolation:",
          text: "HMAC-SHA256 verification (X-Hub-Signature-256) on incoming Meta requests and isolation of API keys/tokens in server-only secrets.",
        },
        {
          label: "Transport & logging hygiene:",
          text: "HTTPS/TLS encryption in transit, masked customer phone numbers (***XXXX) in queue worker logs, and omission of message bodies from diagnostic logs.",
        },
      ],
    },
    {
      id: "subprocessor-authorization",
      title: "6. Subprocessor Authorization and Notification",
      paragraphs: [
        "Customer grants general written authorization for ClientWeb to engage the subprocessors listed at /subprocessors to deliver the Service. ClientWeb ensures each subprocessor is bound by written contractual terms imposing data protection obligations consistent with this DPA and remains responsible for subprocessor performance under applicable law.",
        "ClientWeb will update the /subprocessors page prior to authorizing any new subprocessor for Customer Personal Data, giving Customer a reasonable opportunity to object on legitimate data protection grounds via /contact.",
      ],
    },
    {
      id: "data-subject-assistance",
      title: "7. Data Subject / Data Principal Rights Assistance",
      paragraphs: [
        "Taking into account the nature of the processing, ClientWeb will provide reasonable assistance to Customer—through workspace dashboard access and support requests via /contact—to enable Customer to respond to requests from end customers exercising rights of access, correction, erasure, or objection under applicable law.",
      ],
    },
    {
      id: "breach-notification",
      title: "8. Personal Data Breach Notification",
      paragraphs: [
        "Upon becoming aware of a confirmed Personal Data Breach affecting Customer Personal Data, ClientWeb will notify Customer without undue delay so Customer can meet its statutory reporting obligations (including applicable 72-hour regulator/board notification windows under GDPR, UK GDPR, or India's DPDP Rules, 2025 once in force, and cybersecurity reporting obligations).",
        "Such notification will include known details of the nature of the breach, categories/approximate scope affected, likely consequences, and containment measures taken or proposed, as information becomes available.",
      ],
    },
    {
      id: "deletion-or-return",
      title: "9. Deletion or Return of Data",
      paragraphs: [
        "Upon termination of the Service or upon Customer's written request submitted via /contact, ClientWeb will, at Customer's election, return or delete Customer Personal Data from active production workspaces within a commercially reasonable operational timeframe, unless applicable law requires continued storage.",
      ],
    },
    {
      id: "audits-and-transfers",
      title: "10. Audits, Compliance Assistance, and International Transfers",
      paragraphs: [
        "ClientWeb will make available to Customer information reasonably necessary to demonstrate compliance with this DPA and will support reasonable audit inquiries upon reasonable prior written notice, during normal business hours, under confidentiality obligations, and without compromising the security or privacy of other tenant workspaces.",
        "Where Customer Personal Data is transferred internationally across cloud infrastructure regions (see /subprocessors), such transfers are subject to contractual safeguards and applicable cross-border transfer requirements under GDPR, UK GDPR, and India's DPDP framework.",
      ],
    },
  ],
};

export const SUBPROCESSORS_DOC: LegalDocumentDefinition = {
  slug: "subprocessors",
  href: "/subprocessors",
  title: "Subprocessors",
  shortTitle: "Subprocessors",
  eyebrow: "Verified Infrastructure Providers",
  subtitle:
    "Accurate inventory of third-party service providers actively used by ClientWeb in production to host data, process WhatsApp messages, run AI inference, and send notifications.",
  seoDescription:
    "List of active ClientWeb subprocessors—Meta WhatsApp Cloud API, Supabase, Cloudflare, Groq, Vercel, and Resend—with their purpose and processed data categories.",
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      id: "subprocessors-overview",
      title: "1. How ClientWeb Uses Subprocessors",
      paragraphs: [
        "ClientWeb engages specialized third-party cloud, messaging, AI inference, and email delivery providers (\"Subprocessors\") to deliver the Service. Each provider listed below was verified directly against ClientWeb's production architecture and codebase.",
        "Hypothetical or future product integrations (such as external CRM connectors, PDF ingestion pipelines, or email inbox automation marked as coming soon) are NOT active subprocessors and are excluded from this disclosure unless and until enabled.",
      ],
    },
    {
      id: "active-subprocessors-table",
      title: "2. Active Subprocessors List",
      paragraphs: [
        "The table below summarizes each active Subprocessor, its operational role, and the categories of data it may process:",
      ],
      table: {
        caption: "Active Subprocessors verified in the ClientWeb production stack",
        headers: ["Provider", "Role & Purpose", "Categories of Information Processed"],
        rows: [
          [
            "Meta Platforms (WhatsApp Business Platform / Cloud API)",
            "Inbound webhook event delivery and outbound WhatsApp message transmission (Graph API v27.0).",
            "End-customer WhatsApp phone numbers (wa_id), WhatsApp message IDs, inbound/outbound message content, and business Phone Number IDs.",
          ],
          [
            "Supabase",
            "Managed PostgreSQL database hosting, Row-Level Security (RLS), and workspace user authentication.",
            "Authorized user account emails/UUIDs, workspace memberships, business instructions and Knowledge Base data, WhatsApp messages, customer memory records, queue job state, and demo requests.",
          ],
          [
            "Cloudflare (Workers & Queues)",
            "Serverless WhatsApp webhook ingestion (fancy-scene-bd4d), HMAC signature verification, durable queuing (clientweb-message-queue, clientweb-message-dlq), health checks, and operational monitoring.",
            "Transient webhook payloads, business Phone Number IDs, durable job IDs, masked customer identifiers (***XXXX) in logs, and technical error/latency metadata.",
          ],
          [
            "Groq",
            "Large-language-model AI inference (openai/gpt-oss-120b) for automated customer replies and communication preference / memory extraction on text messages.",
            "Business instructions/Knowledge Base context, up to 10 recent conversation messages, saved customer memory, and incoming customer text message content. (Not invoked for non-text media fallbacks.)",
          ],
          [
            "Vercel",
            "Web hosting and serverless execution for the ClientWeb marketing site, public /contact and /api/demo-request endpoints, and authenticated business dashboard.",
            "HTTP request metadata, authenticated dashboard session traffic, business settings updates, and demo inquiry form payloads.",
          ],
          [
            "Resend",
            "Transactional email delivery for internal team notifications when a visitor submits the demo/contact request form.",
            "Demo requester name, business name, work email, optional WhatsApp number, business type, automation requirements, and reference ID (CW-DEMO-*).",
          ],
        ],
      },
    },
    {
      id: "subprocessor-updates",
      title: "3. Updates, Notifications, and Objections",
      paragraphs: [
        "We review our infrastructure providers regularly and will update this page (along with the \"Last updated\" date) before onboarding a new active Subprocessor that processes Customer Personal Data.",
        "Business Customers with questions regarding a listed Subprocessor, hosting regions, or contractual objection rights under the Data Processing Addendum (/dpa) may reach us through https://clientweb.inertiva.shop/contact.",
      ],
    },
  ],
};
