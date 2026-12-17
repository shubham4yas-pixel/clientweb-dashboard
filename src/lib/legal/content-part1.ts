import type { LegalDocumentDefinition } from "./types";

const LAST_UPDATED = "December 17, 2026";

export const TERMS_DOC: LegalDocumentDefinition = {
  slug: "terms",
  href: "/terms",
  title: "Terms & Conditions",
  shortTitle: "Terms",
  eyebrow: "Commercial Terms",
  subtitle:
    "Operational terms governing access to the ClientWeb platform, business workspaces, WhatsApp AI automation, and related services at clientweb.inertiva.shop.",
  seoDescription:
    "ClientWeb Terms & Conditions covering workspace ownership, tenant isolation, AI output responsibilities, WhatsApp dependencies, and commercial terms.",
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      id: "scope-and-acceptance",
      title: "1. Scope and Acceptance",
      paragraphs: [
        "These Terms & Conditions (\"Terms\") govern your access to and use of the ClientWeb website (https://clientweb.inertiva.shop), business dashboard, APIs, and connected messaging automation pipelines (collectively, the \"Service\").",
        "ClientWeb is designed for business-to-business (B2B) customer communication and workflow automation—currently supporting WhatsApp Business Cloud API support, structured Knowledge Bases, customer memory, and multi-tenant team workspaces, and designed to support additional channels over time.",
        "By submitting an onboarding or demo request, signing into an authorized workspace, or using the Service on behalf of a business or organization (\"Customer\", \"you\"), you confirm that you have authority to bind that organization to these Terms and acknowledge our Privacy Policy and Acceptable Use Policy.",
      ],
      callout: {
        tone: "info",
        title: "Initial Operational Draft",
        text: "These Terms represent ClientWeb's operational baseline pending formal legal counsel review. Where an executed pilot agreement or written commercial order specifies custom terms (such as entity details, fees, or SLAs), that written agreement governs to the extent of any conflict.",
      },
    },
    {
      id: "registration-and-eligibility",
      title: "2. Account Registration, Onboarding, and Eligibility",
      paragraphs: [
        "ClientWeb does not currently offer open self-service workspace registration. Access to a production business workspace is provisioned through assisted onboarding following a demo or contact request at /contact and verification of your business WhatsApp Phone Number ID.",
        "You must be at least 18 years old (or the age of legal majority in your jurisdiction) and legally capable of entering into binding electronic contracts under applicable law, including the Indian Contract Act, 1872 and the Information Technology Act, 2000.",
      ],
      bullets: [
        {
          label: "Accurate onboarding information:",
          text: "You agree to provide truthful, current, and complete business and contact details during onboarding and to keep those details updated.",
        },
        {
          label: "Authorized personnel only:",
          text: "Workspace accounts may only be used by authorized owners, administrators, and staff members assigned to your business workspace.",
        },
      ],
    },
    {
      id: "workspace-ownership-and-isolation",
      title: "3. Workspace Ownership and Multi-Tenant Isolation",
      paragraphs: [
        "Each ClientWeb customer is provisioned an isolated business workspace identified by a workspace identifier and mapped to your designated WhatsApp Phone Number ID. Database Row-Level Security (RLS) and server-side membership checks restrict dashboard access strictly to authorized members of that workspace.",
      ],
      bullets: [
        {
          label: "Workspace roles:",
          text: "ClientWeb supports administrative roles (owner and admin), which may edit business profile details, AI Assistant instructions, and Knowledge Base entries, as well as read-only staff roles.",
        },
        {
          label: "Customer control:",
          text: "The Customer entity designated during onboarding retains administrative control over its workspace and is responsible for requesting role changes or revoking access when team members leave.",
        },
      ],
    },
    {
      id: "security-and-customer-responsibilities",
      title: "4. Account Security and Customer Responsibilities",
      paragraphs: [
        "You are responsible for maintaining the confidentiality of dashboard login credentials, managing access to your Meta / WhatsApp Business Manager account, and ensuring all activities within your workspace comply with these Terms and applicable law.",
      ],
      bullets: [
        {
          label: "Credential protection:",
          text: "Do not share user login passwords across multiple individuals or attempt to inspect or bypass workspace authentication or rate-limiting protections.",
        },
        {
          label: "Incident reporting:",
          text: "Notify us promptly via our contact page at /contact if you suspect unauthorized access to your workspace or compromise of a connected WhatsApp number.",
        },
        {
          label: "End-customer permissions:",
          text: "You are solely responsible for providing transparent privacy notices and obtaining all valid consents and WhatsApp opt-ins required before end customers communicate through your connected business number.",
        },
      ],
    },
    {
      id: "subscriptions-billing-and-refunds",
      title: "5. Subscriptions, Fees, Billing, Cancellations, and Refunds",
      paragraphs: [
        "Any pilot program access, subscription fees, billing intervals, invoicing terms, applicable taxes (including Goods and Services Tax where applicable), cancellation notice periods, and refund eligibility are governed strictly by the written order form, pilot agreement, or commercial proposal agreed between ClientWeb and the Customer.",
        "ClientWeb does not publish universal self-serve pricing tiers or blanket refund guarantees on this website. Unless expressly stated otherwise in an executed commercial agreement, fees already incurred for completed billing periods or third-party messaging/AI usage are non-refundable except where required by mandatory applicable law.",
      ],
    },
    {
      id: "acceptable-use-reference",
      title: "6. Acceptable Use and Prohibited Activities",
      paragraphs: [
        "Your use of the Service is subject to our Acceptable Use Policy (/acceptable-use). You may not use ClientWeb to send unsolicited bulk messages or spam, violate Meta's WhatsApp Business Messaging or Commerce Policies, impersonate another business, process prohibited sensitive data unlawfully, or interfere with platform security and multi-tenant isolation.",
      ],
    },
    {
      id: "whatsapp-and-third-party-dependencies",
      title: "7. WhatsApp and Third-Party Service Dependencies",
      paragraphs: [
        "ClientWeb integrates with independent third-party platforms—including Meta Platforms (WhatsApp Cloud API), Groq AI inference, Supabase, Cloudflare, Vercel, and Resend—as further described in our Subprocessors disclosure (/subprocessors).",
      ],
      bullets: [
        {
          label: "Meta policy compliance:",
          text: "Your WhatsApp number and messaging templates remain subject to Meta's WhatsApp Business Terms, Messaging Policy, quality ratings, and rate limits. Meta may suspend, throttle, or reject numbers independently of ClientWeb.",
        },
        {
          label: "Upstream availability:",
          text: "ClientWeb is not liable for outages, delays, API deprecations, rate-limit errors, or service changes caused by Meta, AI model providers, or cloud infrastructure outside ClientWeb's reasonable control.",
        },
      ],
    },
    {
      id: "ai-responses-and-limitations",
      title: "8. AI-Generated Responses and Customer Review Obligations",
      paragraphs: [
        "ClientWeb uses large-language-model inference (currently Groq-hosted models) combined with your configured Business Instructions, Knowledge Base entries (FAQs, business info, products/services), recent conversation history, and saved customer communication preferences to generate automated WhatsApp replies.",
      ],
      bullets: [
        {
          label: "Probabilistic nature:",
          text: "AI-generated outputs are probabilistic and may occasionally contain errors, omissions, or misinterpretations, particularly when customer queries are ambiguous or business knowledge is incomplete.",
        },
        {
          label: "No professional advice:",
          text: "Automated responses do not constitute regulated medical, legal, financial, tax, or emergency advice. You must not rely on AI automation for life-safety or regulated high-stakes decisions without human oversight.",
        },
        {
          label: "Customer supervision:",
          text: "You remain solely responsible for configuring accurate business information, setting clear response scope boundaries and fallback escalation messages, and periodically reviewing Conversations (/conversations) and Knowledge Base accuracy.",
        },
      ],
    },
    {
      id: "intellectual-property",
      title: "9. Intellectual Property and Customer Content",
      paragraphs: [
        "ClientWeb retains all right, title, and interest in and to the Service, user interface, software architecture, branding, and documentation. Nothing in these Terms transfers ownership of ClientWeb's intellectual property to you.",
        "As between you and ClientWeb, you retain all ownership rights in your Business Instructions, Knowledge Base entries, product catalogs, and end-customer conversation/memory records (\"Customer Content\"). You grant ClientWeb a limited, non-exclusive, worldwide license to host, process, transmit, and display Customer Content solely as necessary to provide, secure, and support the Service.",
      ],
    },
    {
      id: "availability-maintenance-and-changes",
      title: "10. Service Availability, Maintenance, and Changes",
      paragraphs: [
        "ClientWeb provides the Service on a commercially reasonable, \"as available\" operational basis and does not guarantee uninterrupted, error-free operation or specific uptime percentages unless separately committed in a written Service Level Agreement.",
        "We may update features, modify underlying AI models or infrastructure providers, or perform scheduled or emergency maintenance to preserve reliability and security. Features labeled as preview or coming soon (such as website crawling or document ingestion) are not active production commitments until formally enabled.",
      ],
    },
    {
      id: "suspension-and-termination",
      title: "11. Suspension and Termination",
      paragraphs: [
        "You may request discontinuation of your workspace at any time through our contact page (/contact) or per your written agreement. ClientWeb may suspend or terminate access immediately upon notice if:",
      ],
      bullets: [
        {
          text: "You breach these Terms or the Acceptable Use Policy, or create material security or multi-tenant isolation risks;",
        },
        {
          text: "Your WhatsApp activity triggers Meta policy enforcement, excessive user blocks, or spam reports; or",
        },
        {
          text: "Continued provision of the Service becomes unlawful or impracticable due to upstream provider termination or legal order.",
        },
      ],
    },
    {
      id: "disclaimers-and-liability",
      title: "12. Disclaimers and Limitation of Liability",
      paragraphs: [
        "To the maximum extent permitted by applicable law, the Service is provided \"as is\" and \"as available\" without implied warranties of merchantability, fitness for a particular purpose, or non-infringement. ClientWeb does not warrant that AI replies will always be accurate or achieve specific commercial outcomes.",
        "To the maximum extent permitted by applicable law, neither party shall be liable for any indirect, incidental, special, consequential, or punitive damages, or for loss of profits, revenue, business opportunities, or goodwill arising out of or relating to the Service.",
        "Nothing in these Terms excludes or limits liability that cannot legally be excluded or limited under applicable law—including liability for fraud, fraudulent misrepresentation, willful misconduct, gross negligence where non-excludable, or statutory obligations that cannot be contractually waived.",
      ],
    },
    {
      id: "indemnification",
      title: "13. Indemnification",
      paragraphs: [
        "To the extent permitted by applicable law, Customer agrees to defend, indemnify, and hold harmless ClientWeb from and against third-party claims, regulatory penalties, damages, and reasonable legal costs arising out of: (a) Customer Content or inaccurate business pricing/policy information configured by Customer; (b) Customer's failure to obtain valid WhatsApp opt-ins or privacy notices; or (c) Customer's breach of Meta policies or the Acceptable Use Policy.",
      ],
    },
    {
      id: "governing-law-and-disputes",
      title: "14. Governing Law and Dispute Resolution",
      paragraphs: [
        "These Terms are intended to be governed by and construed in accordance with the laws of India, without regard to conflict-of-law principles, except where mandatory consumer or data protection laws in another jurisdiction require otherwise.",
        "Before initiating formal proceedings, the parties agree to make a good-faith effort to resolve any dispute informally within 30 days after written notice submitted via /contact. Specific legal entity identification, registered office details, and designated court or arbitration seat (if any) will be confirmed in your written commercial order or upon publication of full corporate details.",
      ],
    },
    {
      id: "changes-and-contact",
      title: "15. Changes to These Terms and Contact",
      paragraphs: [
        "We may update these Terms periodically to reflect platform improvements, third-party policy updates, or legal developments. The \"Last updated\" date at the top of this page indicates the most recent revision.",
        "Questions regarding these Terms, commercial agreements, or legal notices may be submitted through our contact page at https://clientweb.inertiva.shop/contact.",
      ],
    },
  ],
};

export const PRIVACY_DOC: LegalDocumentDefinition = {
  slug: "privacy",
  href: "/privacy",
  title: "Privacy Policy",
  shortTitle: "Privacy",
  eyebrow: "Data Protection & Privacy",
  subtitle:
    "How ClientWeb collects, uses, processes, and safeguards information for business customers, website visitors, and end customers communicating over WhatsApp.",
  seoDescription:
    "ClientWeb Privacy Policy detailing data roles, WhatsApp conversations, customer memory, third-party subprocessors, security controls, and user rights.",
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      id: "roles-and-scope",
      title: "1. Scope and Role Distinction (Business Customers vs. End Customers)",
      paragraphs: [
        "This Privacy Policy explains how ClientWeb (operating at https://clientweb.inertiva.shop) processes personal information across our public website, demo/contact forms, authenticated business dashboard, and WhatsApp automation pipeline.",
        "Understanding our two distinct roles is essential:",
      ],
      bullets: [
        {
          label: "Business Customers & Website Visitors (ClientWeb as Data Controller / Data Fiduciary):",
          text: "When you visit our website, submit a demo request, or sign in to a ClientWeb workspace, ClientWeb determines why and how your account and inquiry data is processed.",
        },
        {
          label: "End Customers on WhatsApp (Business Customer as Controller / Fiduciary; ClientWeb as Processor):",
          text: "When an end user sends a WhatsApp message to a business connected to ClientWeb, that Business Customer decides why those conversations occur and what information its assistant shares. ClientWeb processes end-customer WhatsApp data strictly on behalf of and on the instructions of that Business Customer (governed by our Data Processing Addendum at /dpa).",
        },
      ],
    },
    {
      id: "information-collected",
      title: "2. Information We Collect and Process",
      paragraphs: [
        "Depending on how you interact with ClientWeb, we process the following categories of information actually used by the platform:",
      ],
      bullets: [
        {
          label: "Account and Workspace Information:",
          text: "Work email address, authentication user IDs (Supabase Auth UUIDs), workspace memberships, assigned role (owner, admin, or read-only staff), and business profile fields such as business name and assigned WhatsApp Phone Number ID.",
        },
        {
          label: "Demo and Contact Form Submissions:",
          text: "Your name, business name, work email, optional WhatsApp phone number, business type, automation requirements, and a generated submission reference ID (CW-DEMO-*), along with short-lived hashed IP/email rate-limit checks in server memory to prevent spam.",
        },
        {
          label: "WhatsApp Conversations and Phone Numbers:",
          text: "End-customer WhatsApp identifiers/phone numbers (wa_id), Meta message IDs (wa_message_id), inbound customer text messages (or non-text attachment type placeholders such as image or audio), and outbound assistant replies stored within the relevant business workspace.",
        },
        {
          label: "Customer Memory and Knowledge Base Data:",
          text: "Structured Knowledge Base entries (FAQs, operating hours, service area, policies, products/services) and business AI instructions entered by the Business Customer, plus per-customer conversation preferences (such as concise vs. detailed reply style) and concise non-sensitive memory summaries extracted from WhatsApp interactions.",
        },
        {
          label: "Technical, Security, and Diagnostic Data:",
          text: "HTTP request metadata, essential session/workspace cookies, webhook signature verification outcomes, queue job IDs, error codes, and stage-level processing latencies. In queue processing logs, end-customer phone numbers are masked to the last four digits (for example, ***1234), and message bodies are omitted from operational logs.",
        },
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "3. Purposes and Legal Bases for Processing",
      paragraphs: [
        "We process personal information only for specific, legitimate operational purposes:",
      ],
      bullets: [
        {
          label: "Service delivery and workspace access:",
          text: "To authenticate authorized users, isolate tenant workspaces, route incoming WhatsApp messages to the right business, generate context-aware replies, and display conversation history (contractual necessity / performance of requested service).",
        },
        {
          label: "Onboarding and demo inquiries:",
          text: "To record and respond to demo or pilot requests submitted through /contact and deliver internal notification emails (consent / affirmative request and legitimate business interest).",
        },
        {
          label: "Security, reliability, and abuse prevention:",
          text: "To validate Meta webhook HMAC signatures, deduplicate queued messages, prevent form spam via honeypot and rate-limit checks, and monitor system errors (legitimate interests and legal/security compliance).",
        },
      ],
      callout: {
        tone: "info",
        title: "Regulatory Frameworks Referenced",
        text: "This policy is drafted with reference to India's Digital Personal Data Protection Act, 2023 (DPDP Act) and DPDP Rules, 2025 (notified November 2025 with phased commencement through May 2027), India's Information Technology Act, 2000 (including Section 43A / SPDI Rules while in effect and CERT-In directions), and EU/UK GDPR principles where international users are involved. This disclosure does not constitute a formal compliance certification.",
      },
    },
    {
      id: "business-customer-obligations",
      title: "4. Business Customer Notice and Permission Responsibilities",
      paragraphs: [
        "Every Business Customer using ClientWeb is independently responsible for ensuring it has a lawful basis, transparent privacy notice, and valid WhatsApp opt-in consent before directing end customers to message its WhatsApp line or submitting personal data into Knowledge Base or instruction fields.",
        "Businesses must not configure ClientWeb to solicit government ID numbers, banking or payment card credentials, medical diagnoses, passwords, or other regulated sensitive personal data over automated WhatsApp chats.",
      ],
    },
    {
      id: "third-party-processing",
      title: "5. Sharing with Third-Party Service Providers (Subprocessors)",
      paragraphs: [
        "ClientWeb does not sell personal information or share it with third-party data brokers or advertisers. To operate the platform, information is processed by the following verified infrastructure and API providers (detailed at /subprocessors):",
      ],
      bullets: [
        {
          label: "Meta Platforms (WhatsApp Cloud API):",
          text: "Delivers inbound customer WhatsApp messages to our webhook and transmits outbound replies.",
        },
        {
          label: "Supabase:",
          text: "Hosts PostgreSQL database tables, authentication records, and Row-Level Security enforcement.",
        },
        {
          label: "Cloudflare (Workers & Queues):",
          text: "Receives and verifies webhook signatures, queues asynchronous message jobs, handles retries/dead-letters, and captures operational error telemetry.",
        },
        {
          label: "Groq:",
          text: "Provides AI model inference (openai/gpt-oss-120b) to extract non-sensitive customer preferences and generate automated WhatsApp responses.",
        },
        {
          label: "Vercel:",
          text: "Hosts and serves the Next.js marketing website, API endpoints, and business dashboard.",
        },
        {
          label: "Resend:",
          text: "Delivers internal team notification emails when a visitor submits the demo/contact form.",
        },
      ],
      paragraphsAfter: undefined,
    } as never,
  ],
};

// Re-declare PRIVACY_DOC cleanly without type assertion hack:
PRIVACY_DOC.sections[4] = {
  id: "third-party-processing",
  title: "5. Sharing with Third-Party Service Providers (Subprocessors)",
  paragraphs: [
    "ClientWeb does not sell personal information or share it with third-party data brokers or advertisers. To operate the platform, information is processed by the following verified active providers (see /subprocessors for full details):",
  ],
  bullets: [
    {
      label: "Meta Platforms (WhatsApp Cloud API):",
      text: "Delivers inbound customer WhatsApp messages to our webhook and transmits outbound replies.",
    },
    {
      label: "Supabase:",
      text: "Hosts PostgreSQL database tables, user authentication, and Row-Level Security enforcement.",
    },
    {
      label: "Cloudflare (Workers & Queues):",
      text: "Receives and verifies webhook signatures, queues asynchronous message jobs, handles retries and dead-letters, and captures operational telemetry.",
    },
    {
      label: "Groq:",
      text: "Provides AI model inference (openai/gpt-oss-120b) to extract non-sensitive communication preferences and generate automated WhatsApp replies.",
    },
    {
      label: "Vercel:",
      text: "Hosts and executes the Next.js marketing website, API routes, and business dashboard.",
    },
    {
      label: "Resend:",
      text: "Delivers internal team notification emails when a visitor submits the demo/contact form.",
    },
  ],
};

PRIVACY_DOC.sections.push(
  {
    id: "international-transfers",
    title: "6. International Data Transfers",
    paragraphs: [
      "Because ClientWeb relies on globally distributed cloud hosting, authentication, queuing, and AI inference providers (Vercel, Supabase, Cloudflare, Groq, Meta, and Resend), personal information may be processed in data centers outside India or outside the European Economic Area (EEA) and the United Kingdom.",
      "Where cross-border transfers occur, we rely on contractual protections and vendor security controls appropriate to the nature of the processing, and align with applicable cross-border transfer rules under the DPDP Act, GDPR, and UK GDPR.",
    ],
  },
  {
    id: "storage-retention-deletion",
    title: "7. Storage, Retention, and Deletion",
    paragraphs: [
      "We do not publish a single fixed day-count retention schedule across all data types at this stage. Instead, account records, Business Knowledge Base content, WhatsApp conversations, and customer memory are retained for as long as a Business Customer workspace remains active, or as reasonably necessary to provide the Service, resolve disputes, maintain operational reliability, and comply with legal obligations.",
      "Demo and contact requests are retained in our lead database to follow up on onboarding inquiries. Business Customers may request export or deletion of workspace records via /contact.",
    ],
  },
  {
    id: "security-safeguards",
    title: "8. Security Safeguards",
    paragraphs: [
      "ClientWeb applies technical and organizational safeguards designed to protect multi-tenant data:",
    ],
    bullets: [
      {
        label: "Tenant isolation & least privilege:",
        text: "PostgreSQL Row-Level Security (RLS), server-side business_users membership verification, role-based write checks (owner/admin vs. read-only staff), and fail-closed admin allowlists for internal demo leads.",
      },
      {
        label: "Webhook & transport security:",
        text: "HTTPS/TLS encryption in transit, constant-time HMAC-SHA256 verification (X-Hub-Signature-256) on incoming Meta webhooks, and strict separation of API secrets inside server-only environments.",
      },
      {
        label: "Privacy-conscious logging:",
        text: "Queue worker logs mask customer phone numbers (***XXXX) and omit message contents and API credentials.",
      },
    ],
  },
  {
    id: "rights-and-grievances",
    title: "9. Data Subject Rights and Grievance Procedures",
    paragraphs: [
      "Depending on your jurisdiction (such as India's DPDP Act, EU GDPR, or UK GDPR), individuals may have rights to request access, correction, updating, erasure, restriction, or withdrawal of consent (where processing relies on consent), as well as the right to lodge a complaint or grievance.",
      "If you are an end customer who communicated with a business via WhatsApp, please contact that business directly first, as that business controls your conversation data and instructs ClientWeb on deletion or updates. Business Customers and website visitors may submit privacy requests or grievances through /contact. Dedicated Grievance Officer / DPO contact details will be published once finalized by the operator.",
    ],
  },
  {
    id: "childrens-data",
    title: "10. Children's Data",
    paragraphs: [
      "ClientWeb is a B2B platform intended for commercial entities and authorized adult representatives (18 years and older). We do not knowingly collect personal data directly from children. Business Customers must not configure ClientWeb to collect or process personal data of children without verifiable parental consent and lawful authorization where required.",
    ],
  },
  {
    id: "cookies-and-tracking",
    title: "11. Cookies and Local Storage",
    paragraphs: [
      "ClientWeb uses only strictly essential authentication and workspace-selection cookies, plus local browser storage for your Light/Dark/System theme preference. We do not use advertising or third-party analytics tracking cookies. Full details are set out in our Cookie Policy (/cookies).",
    ],
  },
  {
    id: "changes-and-contact",
    title: "12. Updates and Contact Procedures",
    paragraphs: [
      "We may update this Privacy Policy as our platform or applicable privacy laws evolve. The \"Last updated\" date reflects the latest version. To submit a privacy request, deletion inquiry, or grievance, please use https://clientweb.inertiva.shop/contact.",
    ],
  },
);

export const ACCEPTABLE_USE_DOC: LegalDocumentDefinition = {
  slug: "acceptable-use",
  href: "/acceptable-use",
  title: "Acceptable Use Policy",
  shortTitle: "Acceptable Use",
  eyebrow: "Platform Conduct & Messaging Rules",
  subtitle:
    "Mandatory rules governing WhatsApp outreach, opt-in compliance, AI automation behavior, data collection, and security boundaries on ClientWeb.",
  seoDescription:
    "ClientWeb Acceptable Use Policy covering WhatsApp opt-in consent, anti-spam, AI safety boundaries, prohibited activities, and enforcement.",
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      id: "purpose-and-applicability",
      title: "1. Purpose and Applicability",
      paragraphs: [
        "This Acceptable Use Policy (\"AUP\") applies to all Business Customers, workspace owners, administrators, staff members, and technical integrations using ClientWeb. Violations of this AUP may result in immediate throttling, suspension, or termination of workspace access to protect end users, maintain WhatsApp Cloud API standing, and safeguard multi-tenant reliability.",
      ],
    },
    {
      id: "spam-and-unsolicited-messaging",
      title: "2. Unsolicited Messaging and Spam",
      paragraphs: [
        "You may not use ClientWeb to send unsolicited bulk communications, commercial spam, repetitive automated follow-ups to unresponsive recipients, or messages to purchased, rented, or scraped phone number lists.",
      ],
    },
    {
      id: "whatsapp-opt-in-requirements",
      title: "3. WhatsApp Opt-In and Meta Policy Compliance",
      paragraphs: [
        "All WhatsApp communications connected to ClientWeb must comply with Meta's WhatsApp Business Messaging Policy and WhatsApp Commerce Policy:",
      ],
      bullets: [
        {
          label: "Valid affirmative opt-in:",
          text: "Before initiating business-to-customer messages outside an active user-initiated 24-hour customer service window, you must obtain clear, verifiable opt-in permission from the recipient that clearly identifies your business name.",
        },
        {
          label: "No deceptive or bundled consent:",
          text: "Pre-ticked consent boxes or consent buried silently in general terms do not constitute valid WhatsApp opt-in.",
        },
        {
          label: "Respect opt-outs immediately:",
          text: "If an end customer asks to stop receiving messages or expresses an objection, you must promptly respect that request and stop automated outreach.",
        },
      ],
    },
    {
      id: "fraud-impersonation-and-illegal-use",
      title: "4. Fraud, Impersonation, and Illegal Activities",
      paragraphs: [
        "You may not use ClientWeb for any unlawful purpose or in connection with:",
      ],
      bullets: [
        {
          text: "Phishing, financial scams, deceptive pricing, fake order confirmations, or unauthorized collection of payment credentials, OTPs, or government ID numbers;",
        },
        {
          text: "Impersonating another business, government body, brand, or individual, or connecting a WhatsApp Phone Number ID you are not authorized to operate; or",
        },
        {
          text: "Promoting illegal goods, counterfeit items, controlled substances, weapons, gambling, or other products/services prohibited under applicable law or Meta's WhatsApp Commerce Policy.",
        },
      ],
    },
    {
      id: "harassment-and-abusive-content",
      title: "5. Harassment and Abusive Content",
      paragraphs: [
        "You must not configure instructions, Knowledge Base entries, or automated replies that generate or transmit threats, harassment, hate speech, discrimination, defamatory statements, sexually explicit material, or content exploiting minors.",
      ],
    },
    {
      id: "misuse-of-ai-automation",
      title: "6. Misuse of AI Automation",
      paragraphs: [
        "Business Customers must configure AI Assistant instructions, Response Scope, and Fallback Messages responsibly:",
      ],
      bullets: [
        {
          label: "Truthful business representation:",
          text: "Do not instruct the AI assistant to fabricate prices, availability, warranties, medical/legal qualifications, or fake human identities when customers ask for human assistance.",
        },
        {
          label: "Regulated advice prohibition:",
          text: "Do not deploy automated WhatsApp replies as a substitute for licensed medical diagnosis, emergency dispatch, legal representation, or regulated investment advice.",
        },
        {
          label: "No model or prompt abuse:",
          text: "Do not use ClientWeb to test jailbreaks, extract underlying provider credentials, or bypass upstream AI safety restrictions.",
        },
      ],
    },
    {
      id: "unauthorized-data-collection",
      title: "7. Unauthorized Data Collection",
      paragraphs: [
        "You may not use ClientWeb's customer memory or conversation logs to harvest personal information beyond legitimate customer support and operations disclosed in your privacy notice, nor sell, broker, or redistribute end-customer WhatsApp numbers obtained via the Service.",
      ],
    },
    {
      id: "platform-abuse-and-security",
      title: "8. Platform Abuse and Security Restrictions",
      paragraphs: [
        "You may not:",
      ],
      bullets: [
        {
          text: "Attempt to access another business workspace, bypass Row-Level Security, or enumerate user/tenant identifiers;",
        },
        {
          text: "Forge Meta webhook signatures, flood /api/demo-request or webhook endpoints, bypass rate limits, or disrupt Cloudflare Workers/Queues; or",
        },
        {
          text: "Reverse-engineer, scrape, or run unapproved automated vulnerability scans against production infrastructure without prior written authorization.",
        },
      ],
    },
    {
      id: "suspension-and-enforcement",
      title: "9. Suspension and Enforcement",
      paragraphs: [
        "ClientWeb may investigate suspected violations of this AUP and take proportionate action—including warning the workspace owner, disabling automated replies, suspending or terminating workspace access, or reporting unlawful activity to competent authorities or Meta where required.",
        "To report suspected abuse or request clarification on acceptable use, please contact us via https://clientweb.inertiva.shop/contact.",
      ],
    },
  ],
};
