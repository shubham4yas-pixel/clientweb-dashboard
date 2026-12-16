export const AI_INSTRUCTIONS_MAX_CHARS = 10000;

const KB_HEADING = "## Business Knowledge Base";

export interface KnowledgeBaseBusinessInfo {
  hours: string;
  location: string;
  contact: string;
  policies: string;
}

export interface KnowledgeBaseFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface KnowledgeBaseProductItem {
  id: string;
  name: string;
  price: string;
  description: string;
}

export interface BusinessKnowledgeBaseData {
  businessInfo: KnowledgeBaseBusinessInfo;
  faqs: KnowledgeBaseFaqItem[];
  products: KnowledgeBaseProductItem[];
}

export const EMPTY_KNOWLEDGE_BASE: BusinessKnowledgeBaseData = {
  businessInfo: {
    hours: "",
    location: "",
    contact: "",
    policies: "",
  },
  faqs: [],
  products: [],
};

function sanitizeSingleLine(value: string): string {
  return value
    .replace(/\r?\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeMultiline(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => {
      const trimmedEnd = line.trimEnd();
      if (/^(---|#{1,6}\s)/.test(trimmedEnd.trimStart())) {
        return trimmedEnd.replace(/^(---|#{1,6}\s*)/, "");
      }
      return trimmedEnd;
    })
    .join("\n")
    .trim();
}

function formatIndentedLines(label: string, value: string): string[] {
  const lines = value.split("\n");
  const out = [`${label} ${lines[0] ?? ""}`.trimEnd()];
  for (let i = 1; i < lines.length; i += 1) {
    out.push(`  ${lines[i]}`);
  }
  return out;
}

export function sanitizeKnowledgeBase(
  input: BusinessKnowledgeBaseData,
): BusinessKnowledgeBaseData {
  return {
    businessInfo: {
      hours: sanitizeSingleLine(input.businessInfo.hours),
      location: sanitizeSingleLine(input.businessInfo.location),
      contact: sanitizeSingleLine(input.businessInfo.contact),
      policies: sanitizeMultiline(input.businessInfo.policies),
    },
    faqs: input.faqs
      .map((item, idx) => ({
        id: item.id || `faq-${idx + 1}`,
        question: sanitizeSingleLine(item.question),
        answer: sanitizeMultiline(item.answer),
      }))
      .filter((item) => item.question.length > 0 || item.answer.length > 0),
    products: input.products
      .map((item, idx) => ({
        id: item.id || `prod-${idx + 1}`,
        name: sanitizeSingleLine(item.name),
        price: sanitizeSingleLine(item.price),
        description: sanitizeMultiline(item.description),
      }))
      .filter(
        (item) =>
          item.name.length > 0 ||
          item.price.length > 0 ||
          item.description.length > 0,
      ),
  };
}

export function hasKnowledgeBaseContent(kb: BusinessKnowledgeBaseData): boolean {
  const { businessInfo, faqs, products } = kb;
  return (
    businessInfo.hours.length > 0 ||
    businessInfo.location.length > 0 ||
    businessInfo.contact.length > 0 ||
    businessInfo.policies.length > 0 ||
    faqs.length > 0 ||
    products.length > 0
  );
}

/**
 * Serializes business info, products, and FAQs into deterministic LLM-readable
 * Markdown stored inside `clients.ai_instructions` so the existing WhatsApp AI
 * worker uses it automatically per `client_id`.
 */
export function serializeKnowledgeBase(
  rawKb: BusinessKnowledgeBaseData,
): string {
  const kb = sanitizeKnowledgeBase(rawKb);
  if (!hasKnowledgeBaseContent(kb)) {
    return "";
  }

  const lines: string[] = [KB_HEADING];

  const { hours, location, contact, policies } = kb.businessInfo;
  if (hours || location || contact || policies) {
    lines.push("", "### Business Information");
    if (hours) lines.push(`- Hours: ${hours}`);
    if (location) lines.push(`- Location: ${location}`);
    if (contact) lines.push(`- Contact: ${contact}`);
    if (policies) lines.push(...formatIndentedLines("- Policies:", policies));
  }

  if (kb.products.length > 0) {
    lines.push("", "### Products & Services");
    for (const product of kb.products) {
      lines.push(`- Name: ${product.name}`);
      if (product.price) lines.push(`  Price: ${product.price}`);
      if (product.description) {
        lines.push(...formatIndentedLines("  Details:", product.description));
      }
    }
  }

  if (kb.faqs.length > 0) {
    lines.push("", "### Frequently Asked Questions");
    for (const faq of kb.faqs) {
      lines.push(`- Q: ${faq.question}`);
      lines.push(...formatIndentedLines("  A:", faq.answer));
    }
  }

  return lines.join("\n");
}

function findKnowledgeBaseStartIndex(raw: string): {
  coreEnd: number;
  kbStart: number;
} | null {
  const markerPatterns = [
    `\n\n---\n${KB_HEADING}`,
    `\n---\n${KB_HEADING}`,
  ];

  for (const pattern of markerPatterns) {
    const idx = raw.indexOf(pattern);
    if (idx !== -1) {
      return {
        coreEnd: idx,
        kbStart: idx + pattern.indexOf(KB_HEADING),
      };
    }
  }

  if (raw.startsWith(`---\n${KB_HEADING}`)) {
    return { coreEnd: 0, kbStart: 4 };
  }

  if (raw.startsWith(KB_HEADING)) {
    return { coreEnd: 0, kbStart: 0 };
  }

  const inlineIdx = raw.indexOf(`\n${KB_HEADING}`);
  if (inlineIdx !== -1) {
    return { coreEnd: inlineIdx, kbStart: inlineIdx + 1 };
  }

  return null;
}

export function parseAiInstructionsWithKnowledgeBase(
  rawInstructions: string | null | undefined,
): {
  coreInstructions: string;
  knowledgeBase: BusinessKnowledgeBaseData;
  kbSectionLength: number;
} {
  const raw = (rawInstructions ?? "").replace(/\r\n/g, "\n");
  const match = findKnowledgeBaseStartIndex(raw);

  if (!match) {
    return {
      coreInstructions: raw.trim(),
      knowledgeBase: {
        businessInfo: { ...EMPTY_KNOWLEDGE_BASE.businessInfo },
        faqs: [],
        products: [],
      },
      kbSectionLength: 0,
    };
  }

  const coreInstructions = raw.slice(0, match.coreEnd).trim();
  const kbSection = raw.slice(match.kbStart);
  const kbLines = kbSection.split("\n");

  const businessInfo: KnowledgeBaseBusinessInfo = {
    hours: "",
    location: "",
    contact: "",
    policies: "",
  };
  const faqs: KnowledgeBaseFaqItem[] = [];
  const products: KnowledgeBaseProductItem[] = [];

  let section: "info" | "products" | "faqs" | null = null;
  let activeField:
    | { kind: "policy" }
    | { kind: "product_desc"; index: number }
    | { kind: "faq_answer"; index: number }
    | null = null;

  for (const line of kbLines) {
    if (line === KB_HEADING) {
      activeField = null;
      continue;
    }
    if (line === "### Business Information") {
      section = "info";
      activeField = null;
      continue;
    }
    if (line === "### Products & Services") {
      section = "products";
      activeField = null;
      continue;
    }
    if (line === "### Frequently Asked Questions") {
      section = "faqs";
      activeField = null;
      continue;
    }

    if (section === "info") {
      if (line.startsWith("- Hours: ")) {
        businessInfo.hours = line.slice("- Hours: ".length).trim();
        activeField = null;
      } else if (line.startsWith("- Location: ")) {
        businessInfo.location = line.slice("- Location: ".length).trim();
        activeField = null;
      } else if (line.startsWith("- Contact: ")) {
        businessInfo.contact = line.slice("- Contact: ".length).trim();
        activeField = null;
      } else if (line.startsWith("- Policies:")) {
        businessInfo.policies = line.slice("- Policies:".length).trimStart();
        activeField = { kind: "policy" };
      } else if (activeField?.kind === "policy" && line.startsWith("  ")) {
        businessInfo.policies = businessInfo.policies
          ? `${businessInfo.policies}\n${line.slice(2)}`
          : line.slice(2);
      }
      continue;
    }

    if (section === "products") {
      if (line.startsWith("- Name: ")) {
        products.push({
          id: `prod-${products.length + 1}`,
          name: line.slice("- Name: ".length).trim(),
          price: "",
          description: "",
        });
        activeField = null;
      } else if (line.startsWith("  Price: ") && products.length > 0) {
        products[products.length - 1].price = line.slice("  Price: ".length).trim();
        activeField = null;
      } else if (line.startsWith("  Details:") && products.length > 0) {
        const idx = products.length - 1;
        products[idx].description = line.slice("  Details:".length).trimStart();
        activeField = { kind: "product_desc", index: idx };
      } else if (
        activeField?.kind === "product_desc" &&
        line.startsWith("  ")
      ) {
        const idx = activeField.index;
        products[idx].description = products[idx].description
          ? `${products[idx].description}\n${line.slice(2)}`
          : line.slice(2);
      }
      continue;
    }

    if (section === "faqs") {
      if (line.startsWith("- Q: ")) {
        faqs.push({
          id: `faq-${faqs.length + 1}`,
          question: line.slice("- Q: ".length).trim(),
          answer: "",
        });
        activeField = null;
      } else if (line.startsWith("  A:") && faqs.length > 0) {
        const idx = faqs.length - 1;
        faqs[idx].answer = line.slice("  A:".length).trimStart();
        activeField = { kind: "faq_answer", index: idx };
      } else if (
        activeField?.kind === "faq_answer" &&
        line.startsWith("  ")
      ) {
        const idx = activeField.index;
        faqs[idx].answer = faqs[idx].answer
          ? `${faqs[idx].answer}\n${line.slice(2)}`
          : line.slice(2);
      }
    }
  }

  return {
    coreInstructions,
    knowledgeBase: { businessInfo, faqs, products },
    kbSectionLength: kbSection.length,
  };
}

export function composeAiInstructions(
  coreInstructions: string,
  kb: BusinessKnowledgeBaseData,
): {
  combined: string;
  coreLength: number;
  kbSectionLength: number;
  totalLength: number;
  exceedsLimit: boolean;
} {
  const core = coreInstructions.replace(/\r\n/g, "\n").trim();
  const kbBlock = serializeKnowledgeBase(kb);

  let combined = "";
  if (core && kbBlock) {
    combined = `${core}\n\n---\n${kbBlock}`;
  } else if (core) {
    combined = core;
  } else if (kbBlock) {
    combined = `---\n${kbBlock}`;
  }

  return {
    combined,
    coreLength: core.length,
    kbSectionLength: kbBlock.length,
    totalLength: combined.length,
    exceedsLimit: combined.length > AI_INSTRUCTIONS_MAX_CHARS,
  };
}

export function countKnowledgeBaseEntries(kb: BusinessKnowledgeBaseData): number {
  const infoCount = [
    kb.businessInfo.hours,
    kb.businessInfo.location,
    kb.businessInfo.contact,
    kb.businessInfo.policies,
  ].filter((val) => val.trim().length > 0).length;
  return infoCount + kb.faqs.length + kb.products.length;
}
