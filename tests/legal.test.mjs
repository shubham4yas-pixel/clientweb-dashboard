import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = path.join(projectRoot, "src", specifier.slice(2));
      for (const candidate of [base, `${base}.ts`, `${base}.tsx`]) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
        }
      }
    }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file://")) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      for (const candidate of [base, `${base}.ts`, `${base}.tsx`]) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { LEGAL_DOCUMENTS, LEGAL_NAV_ITEMS, LEGAL_LAST_UPDATED } = await import(
  pathToFileURL(path.join(projectRoot, "src/lib/legal/documents.ts")).href
);

const EXPECTED_SLUGS = [
  "terms",
  "privacy",
  "acceptable-use",
  "cookies",
  "dpa",
  "subprocessors",
];

test("1. All six legal documents and App Router page files exist with valid metadata and unique section IDs", () => {
  assert.deepEqual(
    LEGAL_NAV_ITEMS.map((i) => i.slug),
    EXPECTED_SLUGS,
  );

  for (const slug of EXPECTED_SLUGS) {
    const doc = LEGAL_DOCUMENTS[slug];
    assert.ok(doc, `Missing document for ${slug}`);
    assert.equal(doc.href, `/${slug}`);
    assert.equal(doc.lastUpdated, LEGAL_LAST_UPDATED);
    assert.ok(doc.sections.length >= 3, `${slug} should have >= 3 sections`);

    const ids = new Set();
    for (const section of doc.sections) {
      assert.ok(section.id.length > 0);
      assert.equal(ids.has(section.id), false, `Duplicate section id ${section.id}`);
      ids.add(section.id);
      assert.ok(section.paragraphs.length >= 1);
    }

    const pagePath = path.join(projectRoot, "src/app", slug, "page.tsx");
    assert.equal(fs.existsSync(pagePath), true, `Missing ${pagePath}`);
    const pageSource = fs.readFileSync(pagePath, "utf8");
    assert.match(pageSource, /export const metadata:\s*Metadata/);
    assert.match(pageSource, new RegExp(`getLegalDocument\\(["']${slug}["']\\)`));
  }
});

test("2. Proxy public prefixes and bypass list include all six legal routes", () => {
  const proxySource = fs.readFileSync(
    path.join(projectRoot, "src/lib/supabase/proxy.ts"),
    "utf8",
  );
  for (const slug of EXPECTED_SLUGS) {
    const pattern = new RegExp(`["']/${slug}["']`, "g");
    const matches = proxySource.match(pattern) ?? [];
    assert.ok(
      matches.length >= 2,
      `Expected /${slug} in both PUBLIC_PREFIXES and early public bypass`,
    );
  }
});

test("3. Public footer and form/login UI link to the legal pages", () => {
  const footerSource = fs.readFileSync(
    path.join(projectRoot, "src/components/marketing/MarketingFooter.tsx"),
    "utf8",
  );
  for (const slug of EXPECTED_SLUGS) {
    assert.match(footerSource, new RegExp(`href="/${slug}"`));
  }

  const demoFormSource = fs.readFileSync(
    path.join(projectRoot, "src/components/marketing/DemoRequestForm.tsx"),
    "utf8",
  );
  assert.match(demoFormSource, /href="\/terms"/);
  assert.match(demoFormSource, /href="\/privacy"/);

  const loginSource = fs.readFileSync(
    path.join(projectRoot, "src/app/login/page.tsx"),
    "utf8",
  );
  assert.match(loginSource, /href="\/terms"/);
  assert.match(loginSource, /href="\/privacy"/);
  assert.match(loginSource, /href="\/acceptable-use"/);
});

test("4. Cookie Policy, Subprocessors, and legal drafts stay grounded in real app behavior without invented corporate claims", () => {
  const cookiesText = JSON.stringify(LEGAL_DOCUMENTS.cookies);
  assert.match(cookiesText, /clientweb_active_business/);
  assert.match(cookiesText, /clientweb_theme/);
  assert.match(cookiesText, /does NOT currently use third-party analytics cookies/i);

  const subprocessorsText = JSON.stringify(LEGAL_DOCUMENTS.subprocessors);
  for (const provider of [
    "Meta Platforms",
    "Supabase",
    "Cloudflare",
    "Groq",
    "Vercel",
    "Resend",
  ]) {
    assert.match(subprocessorsText, new RegExp(provider));
  }

  // Ensure no fabricated corporate emails or placeholder registration details were published.
  const allDocsText = JSON.stringify(LEGAL_DOCUMENTS);
  assert.equal(allDocsText.includes("legal@"), false);
  assert.equal(allDocsText.includes("privacy@"), false);
  assert.equal(allDocsText.includes("Pvt. Ltd."), false);
  assert.equal(allDocsText.includes("LLP"), false);
});
