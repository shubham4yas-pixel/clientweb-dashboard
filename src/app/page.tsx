import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Brain,
  Building2,
  CheckCircle2,
  Clock,
  Coffee,
  Layers,
  Lock,
  MessageSquare,
  MessagesSquare,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
  Zap,
} from "lucide-react";
import { DemoRequestForm } from "@/components/marketing/DemoRequestForm";
import { HeroIllustration } from "@/components/marketing/HeroIllustration";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";
import { ProductShowcase } from "@/components/marketing/ProductShowcase";
import {
  HashScrollHandler,
  SectionAnchorLink,
} from "@/components/marketing/SectionAnchorLink";

export const metadata: Metadata = {
  title: {
    absolute:
      "ClientWeb — Customer Communication & Business Automation Platform",
  },
  description:
    "ClientWeb is a unified customer communication and business automation platform—starting today with AI-powered WhatsApp support, structured business Knowledge Bases, persistent customer memory, and isolated team workspaces.",
  alternates: {
    canonical: "/",
  },
};

const PROBLEMS_SOLVED = [
  {
    problem: "Repetitive customer questions",
    solution:
      "Your assistant answers recurring inquiries about hours, offerings, and policies using your saved FAQs and Business Information.",
    icon: MessagesSquare,
  },
  {
    problem: "Slow response times",
    solution:
      "Respond promptly on WhatsApp 24/7 via queued webhook processing without leaving customers waiting overnight.",
    icon: Clock,
  },
  {
    problem: "Customer conversations scattered across devices",
    solution:
      "Keep every business WhatsApp thread organized in one multi-user dashboard scoped to your authorized team.",
    icon: Layers,
  },
  {
    problem: "Losing customer context between chats",
    solution:
      "Retain helpful customer preferences—such as concise vs. detailed reply styles—alongside recent conversation history.",
    icon: Brain,
  },
  {
    problem: "Difficulty managing growing message volumes",
    solution:
      "Track inbound and outbound volume in Overview while keeping distinct customer records structured automatically.",
    icon: Zap,
  },
];

const VERIFIED_FEATURES = [
  {
    title: "AI-powered WhatsApp replies",
    description:
      "Automated WhatsApp Cloud API responses generated around your business rules and recent 10-message thread context.",
    icon: MessageSquare,
  },
  {
    title: "Business-specific AI instructions",
    description:
      "Define tone, business category, strict response scope, and custom out-of-scope fallback messages per workspace.",
    icon: Bot,
  },
  {
    title: "Knowledge Base for business information",
    description:
      "Maintain structured FAQs, business details, and products & services synced directly to your assistant. (Website crawling and PDF ingestion remain preview-only.)",
    icon: BookOpen,
  },
  {
    title: "Customer memory & preferences",
    description:
      "Automatically remember helpful non-sensitive customer notes and explicit communication preferences, plus answer memory questions deterministically.",
    icon: Sparkles,
  },
  {
    title: "Persistent conversation history",
    description:
      "Browse clean, chronological customer message timelines inside a responsive split inbox with timestamps and role labels.",
    icon: Clock,
  },
  {
    title: "Multi-business workspace isolation",
    description:
      "Route each WhatsApp Phone Number ID strictly to its own business data, enforced end-to-end with role-based permissions and database isolation.",
    icon: Lock,
  },
  {
    title: "Centralised customer dashboard",
    description:
      "Monitor Overview activity, inspect saved customer context in a detail drawer, and manage team settings in one place.",
    icon: Users,
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Connect your customer channel",
    description:
      "Start by linking your WhatsApp Cloud API Phone Number ID to an isolated ClientWeb workspace with verified webhook security.",
  },
  {
    step: "02",
    title: "Add your business knowledge and rules",
    description:
      "Populate your FAQs, operating details, offerings, response boundaries, and fallback message directly inside your workspace.",
  },
  {
    step: "03",
    title: "Automate repetitive customer enquiries",
    description:
      "Incoming customer messages receive grounded, on-scope AI replies that adapt automatically to saved customer preferences.",
  },
  {
    step: "04",
    title: "Monitor context and scale operations",
    description:
      "Review full read-only chat transcripts, inspect remembered customer details, and build the operational base for future workflows.",
  },
];

const SOLUTIONS = [
  {
    category: "E-commerce & D2C Brands",
    summary:
      "Answer pre-purchase product questions, shipping or return FAQs, and brand care guidance consistently on WhatsApp.",
    example:
      "Illustrative example: Use Products & Services entries and Response Scope rules so customers get accurate catalog policies without off-topic speculation.",
    icon: ShoppingBag,
  },
  {
    category: "Retail Businesses",
    summary:
      "Handle store locations, opening hours, stock availability FAQs, and contact routing across local branches.",
    example:
      "Illustrative example: Maintain separate isolated workspaces per store WhatsApp number with distinct Knowledge Base entries.",
    icon: Store,
  },
  {
    category: "Restaurants & Cafes",
    summary:
      "Share menus, dietary info, weekend timings, and event policies while adapting answers to returning guests' reply styles.",
    example:
      "Illustrative example: Customers asking for concise replies receive short answers automatically on future WhatsApp questions.",
    icon: Coffee,
  },
  {
    category: "Service-Based Businesses",
    summary:
      "Explain service packages, consultation prerequisites, and operating hours around the clock for prospective clients.",
    example:
      "Illustrative example: Combine Business Info and custom fallback messaging so complex requests are politely acknowledged within defined boundaries.",
    icon: Building2,
  },
];

export default function MarketingHomePage() {
  return (
    <div className="min-h-dvh bg-[var(--cw-canvas)] text-[var(--cw-ink)]">
      <HashScrollHandler />
      <MarketingNavbar />

      <main>
        {/* B. HERO SECTION */}
        <section className="relative overflow-hidden border-b border-[var(--cw-border)] pb-16 pt-16 sm:pb-24 sm:pt-24">
          <div
            aria-hidden="true"
            className="cw-hero-grid pointer-events-none absolute inset-0 opacity-75 [mask-image:radial-gradient(ellipse_at_top,black_45%,transparent_80%)]"
          />
          <div
            aria-hidden="true"
            style={{ backgroundImage: "var(--cw-grad-hero-wash)" }}
            className="pointer-events-none absolute inset-0"
          />

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="cw-page-enter cw-text-balance text-4xl font-semibold tracking-[-0.03em] text-[var(--cw-ink)] sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
                Your business deserves a{" "}
                <span className="bg-gradient-to-r from-[#102454] via-[#2563eb] to-[#4f46e5] bg-clip-text text-transparent dark:from-blue-300 dark:via-blue-400 dark:to-indigo-300">
                  smarter way
                </span>{" "}
                to talk to customers.
              </h1>

              <p className="cw-page-enter cw-text-pretty mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--cw-ink-secondary)] sm:text-lg">
                ClientWeb is a unified customer communication and business
                automation platform. Starting today with AI-powered WhatsApp
                customer support, structured business knowledge, and persistent
                customer memory, it brings conversations and workflows into one
                organized workspace.
              </p>

              <div className="cw-page-enter mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <SectionAnchorLink
                  href="/#book-demo"
                  className="cw-btn-gradient inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-7 text-sm font-semibold sm:w-auto"
                >
                  <span>Book a Demo</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </SectionAnchorLink>

                <SectionAnchorLink
                  href="/#showcase"
                  className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-7 text-sm font-semibold text-[var(--cw-ink)] shadow-2xs transition-colors hover:bg-[var(--cw-surface-subtle)] sm:w-auto"
                >
                  Explore the Platform
                </SectionAnchorLink>
              </div>
            </div>

            <div className="mt-14 sm:mt-16">
              <HeroIllustration />
            </div>
          </div>
        </section>

        {/* C. PROBLEM AND SOLUTION */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Why Teams Outgrow Disconnected Tools
                </p>
                <h2 className="cw-text-balance text-3xl font-semibold tracking-[-0.02em] text-[var(--cw-ink)] sm:text-4xl">
                  Built for real customer operations, not generic scripts.
                </h2>
                <p className="cw-text-pretty text-base leading-relaxed text-[var(--cw-ink-secondary)]">
                  When customer communication relies on manual handoffs or
                  brittle keyword bots, teams repeat the same answers all day
                  and lose customer context. ClientWeb brings structure,
                  grounded automation, and persistent customer memory—starting
                  with WhatsApp and designed to unify broader business
                  workflows.
                </p>
              </div>

              <div className="space-y-3.5 lg:col-span-7">
                {PROBLEMS_SOLVED.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.problem}
                      className="cw-card-interactive flex items-start gap-4 p-5 sm:p-6"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-[var(--cw-ink)]">
                          {item.problem}
                        </h3>
                        <p className="cw-text-pretty mt-1.5 text-sm leading-relaxed text-[var(--cw-ink-secondary)]">
                          {item.solution}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* D. PRODUCT FEATURES */}
        <section
          id="features"
          tabIndex={-1}
          className="scroll-mt-20 border-y border-[var(--cw-border)] bg-[var(--cw-surface)] py-16 focus:outline-none sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Platform Capabilities
              </p>
              <h2 className="cw-text-balance mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--cw-ink)] sm:text-4xl">
                Everything live in ClientWeb today
              </h2>
              <p className="cw-text-pretty mt-3 text-base text-[var(--cw-ink-secondary)]">
                Focused capabilities engineered around multi-tenant security,
                business-grounded AI answers, and clear operational oversight.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {VERIFIED_FEATURES.map((feature, index) => {
                const Icon = feature.icon;
                const isLastOdd = index === VERIFIED_FEATURES.length - 1;
                return (
                  <article
                    key={feature.title}
                    className={`cw-card-interactive flex flex-col justify-between p-6 ${
                      isLastOdd ? "sm:col-span-2 lg:col-span-1" : ""
                    }`}
                  >
                    <div>
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] text-blue-600 dark:text-blue-400">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 text-base font-semibold text-[var(--cw-ink)]">
                        {feature.title}
                      </h3>
                      <p className="cw-text-pretty mt-2 text-sm leading-relaxed text-[var(--cw-ink-secondary)]">
                        {feature.description}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="mt-8 rounded-2xl border border-dashed border-[var(--cw-border-strong)] bg-[var(--cw-surface-subtle)]/70 p-6">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="max-w-3xl space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    Broader Platform Roadmap (In Development)
                  </p>
                  <p className="text-sm font-medium text-[var(--cw-ink)]">
                    Expanding beyond WhatsApp into unified customer operations
                  </p>
                  <p className="cw-text-pretty text-xs leading-relaxed text-[var(--cw-ink-secondary)]">
                    ClientWeb&apos;s architecture is built as a unified customer
                    communication and business automation platform—expanding
                    from live WhatsApp Cloud API support toward email
                    communication and automation, CRM and customer lifecycle
                    workflows, business process automation, and external tool
                    integrations. Only features listed above are currently live.
                  </p>
                </div>
                <SectionAnchorLink
                  href="/#book-demo"
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-[var(--cw-border-strong)] bg-[var(--cw-surface)] px-4 text-xs font-semibold text-[var(--cw-ink)] transition-colors hover:bg-[var(--cw-surface-subtle)]"
                >
                  Discuss upcoming workflows
                </SectionAnchorLink>
              </div>
            </div>
          </div>
        </section>

        {/* E. HOW IT WORKS */}
        <section
          id="how-it-works"
          tabIndex={-1}
          style={{ backgroundImage: "var(--cw-grad-navy-depth)" }}
          className="scroll-mt-20 relative overflow-hidden py-16 text-white focus:outline-none sm:py-24"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 top-0 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 bottom-0 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl"
          />

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                How It Works
              </p>
              <h2 className="cw-text-balance mt-2 text-3xl font-semibold tracking-[-0.02em] text-white sm:text-4xl">
                From your first connected channel to organized operations
              </h2>
              <p className="cw-text-pretty mt-3 text-base text-slate-300">
                Launch automated WhatsApp support in your isolated workspace
                without disrupting existing customer relationships.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="flex flex-col justify-between rounded-2xl border border-white/12 bg-white/6 p-6 backdrop-blur-xs"
                >
                  <div>
                    <span className="inline-flex h-8 items-center rounded-lg border border-blue-400/30 bg-blue-500/15 px-2.5 font-mono text-xs font-semibold text-blue-200">
                      Step {item.step}
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="cw-text-pretty mt-2 text-sm leading-relaxed text-slate-300">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* F. SOLUTIONS */}
        <section
          id="solutions"
          tabIndex={-1}
          className="scroll-mt-20 py-16 focus:outline-none sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Solutions by Business Type
                </p>
                <h2 className="cw-text-balance mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--cw-ink)] sm:text-4xl">
                  Tailored instructions for distinct industries
                </h2>
              </div>
              <p className="max-w-md text-xs leading-relaxed text-[var(--cw-muted)]">
                The examples below illustrate how businesses apply ClientWeb&apos;s
                current FAQs, Knowledge Base, AI scope settings, and customer
                memory capabilities.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {SOLUTIONS.map((sol) => {
                const Icon = sol.icon;
                return (
                  <div
                    key={sol.category}
                    className="cw-card-interactive flex flex-col justify-between p-6 sm:p-7"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <div
                          style={{ backgroundImage: "var(--cw-grad-brand)" }}
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-xs"
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <h3 className="text-lg font-semibold text-[var(--cw-ink)]">
                          {sol.category}
                        </h3>
                      </div>
                      <p className="cw-text-pretty mt-4 text-sm leading-relaxed text-[var(--cw-ink-secondary)]">
                        {sol.summary}
                      </p>
                    </div>

                    <div className="mt-5 rounded-xl border border-[var(--cw-border)] bg-[var(--cw-surface-subtle)] p-3.5 text-xs leading-relaxed text-[var(--cw-muted)]">
                      {sol.example}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* G. PRODUCT SHOWCASE */}
        <section
          id="showcase"
          tabIndex={-1}
          className="scroll-mt-20 border-y border-[var(--cw-border)] bg-[var(--cw-surface)] py-16 focus:outline-none sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Inside ClientWeb
              </p>
              <h2 className="cw-text-balance mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--cw-ink)] sm:text-4xl">
                Explore the workspace built for your team
              </h2>
              <p className="cw-text-pretty mt-3 text-base text-[var(--cw-ink-secondary)]">
                Switch between the core views used by business owners and staff
                to inspect conversations, customer memory, knowledge entries, and
                assistant behavior.
              </p>
            </div>

            <div className="mt-10">
              <ProductShowcase />
            </div>
          </div>
        </section>

        {/* H. FINAL CTA & CONTACT / DEMO REQUEST */}
        <section
          id="book-demo"
          tabIndex={-1}
          className="scroll-mt-20 py-16 focus:outline-none sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="space-y-6 lg:col-span-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Book a Walkthrough
                </p>
                <h2 className="cw-text-balance text-3xl font-semibold tracking-[-0.02em] text-[var(--cw-ink)] sm:text-4xl">
                  Ready to make your customer conversations smarter?
                </h2>
                <p className="cw-text-pretty text-base leading-relaxed text-[var(--cw-ink-secondary)]">
                  Tell us about your business and what customer questions you
                  want automated on WhatsApp. We&apos;ll help configure your
                  dedicated workspace and assistant rules.
                </p>

                <ul className="space-y-3 pt-2 text-sm text-[var(--cw-ink-secondary)]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <span>
                      Isolated business workspace routed by your WhatsApp Phone
                      Number ID
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <span>
                      Owner &amp; read-only staff role support baked into every
                      query
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <span>
                      No secrets exposed client-side and strict scope boundaries
                    </span>
                  </li>
                </ul>

                <div className="pt-2">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    <span>Already have an active workspace? Sign In</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7">
                <DemoRequestForm />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* I. FOOTER */}
      <MarketingFooter />
    </div>
  );
}
