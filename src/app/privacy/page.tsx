import type { Metadata } from "next";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import { getLegalDocument } from "@/lib/legal/documents";

const doc = getLegalDocument("privacy");

export const metadata: Metadata = {
  title: doc.title,
  description: doc.seoDescription,
  alternates: { canonical: doc.href },
  openGraph: {
    title: `${doc.title} | ClientWeb`,
    description: doc.seoDescription,
    url: doc.href,
  },
};

export default function PrivacyPage() {
  return <LegalDocumentShell document={doc} />;
}
