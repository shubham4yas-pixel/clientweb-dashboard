import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SectionAnchorLink } from "@/components/marketing/SectionAnchorLink";

export function MarketingFooter() {
  return (
    <footer
      style={{ backgroundImage: "var(--cw-grad-navy-depth)" }}
      className="border-t border-white/10 text-slate-300"
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <BrandLogo variant="light" showSubtitle />
            <p className="cw-text-pretty max-w-sm text-sm leading-relaxed text-slate-300/90">
              A unified customer communication and business automation platform
              built for grounded support, persistent customer context, and clean
              team visibility.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Product
              </p>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <SectionAnchorLink
                    href="/#features"
                    className="transition-colors hover:text-white"
                  >
                    Capabilities
                  </SectionAnchorLink>
                </li>
                <li>
                  <SectionAnchorLink
                    href="/#how-it-works"
                    className="transition-colors hover:text-white"
                  >
                    How It Works
                  </SectionAnchorLink>
                </li>
                <li>
                  <SectionAnchorLink
                    href="/#showcase"
                    className="transition-colors hover:text-white"
                  >
                    Product Showcase
                  </SectionAnchorLink>
                </li>
                <li>
                  <SectionAnchorLink
                    href="/#solutions"
                    className="transition-colors hover:text-white"
                  >
                    Solutions
                  </SectionAnchorLink>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Access
              </p>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link
                    href="/login"
                    className="transition-colors hover:text-white"
                  >
                    Dashboard Sign In
                  </Link>
                </li>
                <li>
                  <SectionAnchorLink
                    href="/#book-demo"
                    className="transition-colors hover:text-white"
                  >
                    Book a Demo
                  </SectionAnchorLink>
                </li>
                <li>
                  <Link
                    href="/contact"
                    className="transition-colors hover:text-white"
                  >
                    Contact Us
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Legal
              </p>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link
                    href="/terms"
                    className="transition-colors hover:text-white"
                  >
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link
                    href="/privacy"
                    className="transition-colors hover:text-white"
                  >
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link
                    href="/acceptable-use"
                    className="transition-colors hover:text-white"
                  >
                    Acceptable Use
                  </Link>
                </li>
                <li>
                  <Link
                    href="/cookies"
                    className="transition-colors hover:text-white"
                  >
                    Cookie Policy
                  </Link>
                </li>
                <li>
                  <Link
                    href="/dpa"
                    className="transition-colors hover:text-white"
                  >
                    Data Processing Addendum
                  </Link>
                </li>
                <li>
                  <Link
                    href="/subprocessors"
                    className="transition-colors hover:text-white"
                  >
                    Subprocessors
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-2 space-y-3 sm:col-span-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Contact &amp; Onboarding
              </p>
              <p className="text-xs leading-relaxed text-slate-300/85">
                Interested in pilot onboarding or connecting a WhatsApp Cloud
                API number? Submit your details through the{" "}
                <Link
                  href="/contact"
                  className="font-medium text-blue-300 underline underline-offset-4 hover:text-white"
                >
                  demo request form
                </Link>
                .
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>ClientWeb — Customer communication &amp; business automation platform.</p>
          <p>Live channel: WhatsApp Cloud API · Multi-tenant workspace architecture.</p>
        </div>
      </div>
    </footer>
  );
}
