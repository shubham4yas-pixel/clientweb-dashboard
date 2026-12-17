import type {
  LegalDocumentDefinition,
  LegalNavItem,
  LegalSlug,
} from "./types";
import {
  ACCEPTABLE_USE_DOC,
  PRIVACY_DOC,
  TERMS_DOC,
} from "./content-part1";
import {
  COOKIES_DOC,
  DPA_DOC,
  SUBPROCESSORS_DOC,
} from "./content-part2";

export const LEGAL_LAST_UPDATED = "December 17, 2026";
export const LEGAL_SITE_URL = "https://clientweb.inertiva.shop";

export const LEGAL_DOCUMENTS: Record<LegalSlug, LegalDocumentDefinition> = {
  terms: TERMS_DOC,
  privacy: PRIVACY_DOC,
  "acceptable-use": ACCEPTABLE_USE_DOC,
  cookies: COOKIES_DOC,
  dpa: DPA_DOC,
  subprocessors: SUBPROCESSORS_DOC,
};

export const LEGAL_NAV_ITEMS: LegalNavItem[] = [
  {
    slug: "terms",
    href: "/terms",
    title: "Terms & Conditions",
    shortTitle: "Terms",
    summary: "Commercial terms, workspace ownership, AI limits, and liability.",
  },
  {
    slug: "privacy",
    href: "/privacy",
    title: "Privacy Policy",
    shortTitle: "Privacy",
    summary: "How business accounts and WhatsApp conversation data are handled.",
  },
  {
    slug: "acceptable-use",
    href: "/acceptable-use",
    title: "Acceptable Use Policy",
    shortTitle: "Acceptable Use",
    summary: "Opt-in rules, anti-spam rules, and permitted AI automation use.",
  },
  {
    slug: "cookies",
    href: "/cookies",
    title: "Cookie Policy",
    shortTitle: "Cookies",
    summary: "Essential session cookies and local theme storage disclosure.",
  },
  {
    slug: "dpa",
    href: "/dpa",
    title: "Data Processing Addendum",
    shortTitle: "DPA",
    summary: "Controller and processor commitments for business customer data.",
  },
  {
    slug: "subprocessors",
    href: "/subprocessors",
    title: "Subprocessors",
    shortTitle: "Subprocessors",
    summary: "Active third-party infrastructure providers powering ClientWeb.",
  },
];

export function getLegalDocument(slug: LegalSlug): LegalDocumentDefinition {
  return LEGAL_DOCUMENTS[slug];
}

export function getAdjacentLegalDocuments(slug: LegalSlug): {
  previous: LegalNavItem | null;
  next: LegalNavItem | null;
} {
  const index = LEGAL_NAV_ITEMS.findIndex((item) => item.slug === slug);
  if (index === -1) return { previous: null, next: null };
  return {
    previous: index > 0 ? LEGAL_NAV_ITEMS[index - 1] : null,
    next:
      index < LEGAL_NAV_ITEMS.length - 1 ? LEGAL_NAV_ITEMS[index + 1] : null,
  };
}
