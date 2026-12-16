import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import type { Metadata } from "next";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL?.startsWith("http")
      ? process.env.NEXT_PUBLIC_SITE_URL
      : "https://clientweb.inertiva.shop",
  ),
  title: {
    default: "ClientWeb — Customer Communication & Business Automation",
    template: "%s | ClientWeb",
  },
  description:
    "ClientWeb is a unified customer communication and business automation platform—starting today with AI-powered WhatsApp customer support, structured business Knowledge Bases, persistent customer memory, and isolated team workspaces.",
  applicationName: "ClientWeb",
  keywords: [
    "customer communication platform",
    "business automation platform",
    "WhatsApp Cloud API automation",
    "AI customer support",
    "customer context and memory",
    "ClientWeb",
  ],
  openGraph: {
    type: "website",
    siteName: "ClientWeb",
    title: "ClientWeb — One Platform for Every Customer Relationship",
    description:
      "A unified customer communication and business automation platform. Start today with AI-powered WhatsApp support, structured business knowledge, and persistent customer memory.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "ClientWeb — Customer Communication & Business Automation",
    description:
      "Unify customer conversations, business knowledge, and AI workflow automation—powered today by WhatsApp Cloud API integration and multi-tenant team workspaces.",
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body className="min-h-dvh bg-[var(--cw-canvas)] text-[var(--cw-ink)] font-sans transition-colors duration-150">
        {children}
      </body>
    </html>
  );
}
