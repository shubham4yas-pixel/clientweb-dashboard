import type { Metadata } from "next";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import { getLegalDocument } from "@/lib/legal/documents";

const doc = getLegalDocument("acceptable-use");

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

export default function AcceptableUsePage() {
  return <LegalDocumentShell document={doc} />;
}
