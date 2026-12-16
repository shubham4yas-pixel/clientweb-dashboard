import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import type { Metadata } from "next";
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
    <html lang="en" className="h-full antialiased">
      <body className="min-h-dvh bg-slate-50 text-slate-900 font-sans">
        {children}
      </body>
    </html>
  );
}
