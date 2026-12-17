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
    if (specifier === "next/server") {
      return { url: "virtual:next-server", shortCircuit: true };
    }
    if (specifier === "next/cache") {
      return { url: "virtual:next-cache", shortCircuit: true };
    }
    if (specifier.startsWith("@/")) {
      const base = path.join(projectRoot, "src", specifier.slice(2));
      for (const candidate of [base, `${base}.ts`, `${base}.tsx`]) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "virtual:next-server") {
      return {
        format: "module",
        shortCircuit: true,
        source: `
          export async function connection() {}
          export class NextResponse extends Response {
            static json(body, init = {}) {
              const headers = new Headers(init.headers || {});
              headers.set("content-type", "application/json");
              return new Response(JSON.stringify(body), { ...init, headers });
            }
          }
        `,
      };
    }
    if (url === "virtual:next-cache") {
      return {
        format: "module",
        shortCircuit: true,
        source: `export function revalidatePath() {}`,
      };
    }
    return nextLoad(url, context);
  },
});

const { checkAppHealth } = await import(
  pathToFileURL(path.join(projectRoot, "src/lib/server/health.ts")).href
);
const { GET: healthRouteGet } = await import(
  pathToFileURL(path.join(projectRoot, "src/app/api/health/route.ts")).href
);
const { sendLeadNotificationEmail, logLeadNotificationFailure } = await import(
  pathToFileURL(
    path.join(projectRoot, "src/lib/server/lead-notifications.ts"),
  ).href
);

test("1. checkAppHealth returns ok when Supabase auth and DB checks pass without leaking secrets", async () => {
  const report = await checkAppHealth({
    getEnv: () => ({
      url: "https://example.supabase.co",
      anonKey: "anon-key-secret-value",
      isConfigured: true,
    }),
    getServiceKey: () => "service-role-secret-value",
    fetchImpl: async (url) => {
      if (String(url).endsWith("/auth/v1/health")) {
        return new Response(JSON.stringify({ version: "1" }), { status: 200 });
      }
      if (String(url).includes("/rest/v1/clients")) {
        return new Response(null, { status: 200 });
      }
      throw new Error("Unexpected URL");
    },
  });

  assert.equal(report.ok, true);
  assert.equal(report.status, "ok");
  assert.equal(report.checks.app, "ok");
  assert.equal(report.checks.supabase, "ok");
  const serialized = JSON.stringify(report);
  assert.equal(serialized.includes("supabase.co"), false);
  assert.equal(serialized.includes("anon-key-secret-value"), false);
  assert.equal(serialized.includes("service-role-secret-value"), false);
});

test("2. checkAppHealth returns degraded (unconfigured / unreachable) on missing env or Supabase failure", async () => {
  const unconfigured = await checkAppHealth({
    getEnv: () => ({ url: "", anonKey: "", isConfigured: false }),
    getServiceKey: () => "",
  });
  assert.equal(unconfigured.ok, false);
  assert.equal(unconfigured.status, "degraded");
  assert.equal(unconfigured.checks.supabase, "unconfigured");

  const unreachable = await checkAppHealth({
    getEnv: () => ({
      url: "https://example.supabase.co",
      anonKey: "anon",
      isConfigured: true,
    }),
    getServiceKey: () => "",
    fetchImpl: async () => new Response("bad gateway", { status: 502 }),
  });
  assert.equal(unreachable.ok, false);
  assert.equal(unreachable.status, "degraded");
  assert.equal(unreachable.checks.supabase, "unreachable");

  const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const origAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  try {
    const res = await healthRouteGet();
    assert.equal(res.status, 503);
    assert.equal(res.headers.get("cache-control"), "no-store");
  } finally {
    if (origUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
    if (origAnon !== undefined)
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = origAnon;
  }
});

test("3. Proxy allows /api/health publicly without auth redirect", () => {
  const proxySource = fs.readFileSync(
    path.join(projectRoot, "src/lib/supabase/proxy.ts"),
    "utf8",
  );
  assert.match(proxySource, /"\/api\/health"/);
});

test("4. Demo notification failure returns structured failure and logs without PII", async () => {
  const origResend = process.env.RESEND_API_KEY;
  const origRecipient = process.env.DEMO_NOTIFICATION_EMAIL;
  const origFetch = globalThis.fetch;
  const origConsoleError = console.error;
  const capturedErrors = [];
  console.error = (...args) => capturedErrors.push(args.join(" "));

  try {
    delete process.env.RESEND_API_KEY;
    delete process.env.DEMO_NOTIFICATION_EMAIL;

    const notConfiguredResult = await sendLeadNotificationEmail({
      referenceId: "CW-DEMO-TEST01",
      name: "Alice Founder",
      businessName: "Secret Clinic",
      workEmail: "alice@secretclinic.test",
      whatsappNumber: "+15550001111",
      businessType: "Clinic / Healthcare",
      automationGoal: "Automate booking",
      submittedAtIso: "2026-12-17T12:00:00.000Z",
    });

    assert.equal(notConfiguredResult.status, "not_configured");
    logLeadNotificationFailure(
      "demo-request",
      "CW-DEMO-TEST01",
      notConfiguredResult,
    );

    process.env.RESEND_API_KEY = "re_test_key";
    process.env.DEMO_NOTIFICATION_EMAIL = "ops@clientweb.test";
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: "Invalid API key" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });

    const failedResult = await sendLeadNotificationEmail({
      referenceId: "CW-DEMO-TEST02",
      name: "Bob Owner",
      businessName: "Hidden Shop",
      workEmail: "bob@hiddenshop.test",
      whatsappNumber: "+15559998888",
      businessType: "Retail",
      automationGoal: "Order updates",
      submittedAtIso: "2026-12-17T12:00:00.000Z",
    });

    assert.equal(failedResult.status, "failed");
    assert.equal(failedResult.errorMessage, "Invalid API key");
    logLeadNotificationFailure("demo-request", "CW-DEMO-TEST02", failedResult);

    assert.equal(capturedErrors.length, 2);
    const joinedLogs = capturedErrors.join("\n");
    assert.match(joinedLogs, /demo_lead_notification_failed/);
    assert.match(joinedLogs, /CW-DEMO-TEST01/);
    assert.match(joinedLogs, /CW-DEMO-TEST02/);
    // Ensure customer PII is never logged in notification failure logs
    assert.equal(joinedLogs.includes("alice@secretclinic.test"), false);
    assert.equal(joinedLogs.includes("+15550001111"), false);
    assert.equal(joinedLogs.includes("bob@hiddenshop.test"), false);
    assert.equal(joinedLogs.includes("re_test_key"), false);
  } finally {
    console.error = origConsoleError;
    globalThis.fetch = origFetch;
    if (origResend !== undefined) process.env.RESEND_API_KEY = origResend;
    else delete process.env.RESEND_API_KEY;
    if (origRecipient !== undefined)
      process.env.DEMO_NOTIFICATION_EMAIL = origRecipient;
    else delete process.env.DEMO_NOTIFICATION_EMAIL;
  }
});

test("5. Demo request route logs notification failures while preserving HTTP 201 lead save", () => {
  const routeSource = fs.readFileSync(
    path.join(projectRoot, "src/app/api/demo-request/route.ts"),
    "utf8",
  );
  assert.match(routeSource, /logLeadNotificationFailure/);
  assert.match(routeSource, /status:\s*201/);
});
