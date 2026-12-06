import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Handled by Cenvora — Agency Operations & Client Portal",
    template: "%s | Handled by Cenvora",
  },
  description:
    "Client portal and agency operations workspace for 3–30 person agencies. Manage deliverable approvals, scope triage, consent-recorded AI calls, WhatsApp logs, and INR billing.",
  keywords: [
    "agency client portal",
    "agency operations software",
    "deliverable approval workflow",
    "scope creep management",
    "INR agency invoicing",
    "AI meeting summaries for agencies",
    "Handled by Cenvora",
  ],
  authors: [{ name: "Cenvora", url: "https://cenvora.co.in" }],
  creator: "Cenvora",
  publisher: "Cenvora",
  metadataBase: new URL("https://cenvora.co.in"),
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "Handled by Cenvora — Agency Operations & Client Portal",
    description:
      "Turn scattered client messages into approved deliverables and paid invoices. Built for 3–30 person agencies with INR & multi-currency billing.",
    url: "https://cenvora.co.in",
    siteName: "Handled by Cenvora",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Handled by Cenvora — Agency Operations & Client Portal",
    description:
      "Client portal, versioned deliverable approvals, scope triage, consent-recorded AI meetings, WhatsApp logs, and INR invoicing in one workspace.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased selection:bg-brand-subtle selection:text-brand-primary">
        {children}
      </body>
    </html>
  );
}
