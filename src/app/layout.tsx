import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import type { Metadata } from "next";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ClientWeb — WhatsApp AI SaaS Dashboard",
    template: "%s | ClientWeb",
  },
  description:
    "Multi-tenant WhatsApp AI assistant SaaS dashboard for managing conversations, customer memory, and assistant workflows.",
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
