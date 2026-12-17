export type LegalSlug =
  | "terms"
  | "privacy"
  | "acceptable-use"
  | "cookies"
  | "dpa"
  | "subprocessors";

export interface LegalNavItem {
  slug: LegalSlug;
  href: `/${LegalSlug}`;
  title: string;
  shortTitle: string;
  summary: string;
}

export interface LegalTableData {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: Array<{
    label?: string;
    text: string;
  }>;
  callout?: {
    tone: "info" | "warning";
    title: string;
    text: string;
  };
  table?: LegalTableData;
}

export interface LegalDocumentDefinition {
  slug: LegalSlug;
  href: `/${LegalSlug}`;
  title: string;
  shortTitle: string;
  eyebrow: string;
  subtitle: string;
  seoDescription: string;
  lastUpdated: string;
  sections: LegalSection[];
}
