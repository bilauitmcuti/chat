import type { Metadata } from "next";
import { headers } from "next/headers";
import React, { Suspense } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeShortcut } from "@/components/theme-shortcut";
import { VersionBanner } from "@/components/version-banner";
import { ZarazPageView } from "@/components/zaraz-page-view";
import { ChatCalendarBootstrap } from "@/components/chat-calendar-bootstrap";
import { PageSeoBlock } from "@/components/page-seo-block";
import { TurnstileSiteKeyProvider } from "@/hooks/use-turnstile-site-key";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { cn } from "@/lib/utils";
import {
  APEX_ORIGIN,
  CHAT_OG_IMAGE_URL,
  CHAT_SEO_DESCRIPTION,
  CHAT_SEO_TITLE,
  CHAT_SHARE_URL,
  shouldAllowSearchIndexing,
  SITE_ORIGIN,
} from "@/lib/page-seo";
import { getTurnstileSiteKey } from "@/lib/turnstile-config";

/**
 * Per-request metadata: robots follow the Host header so only apex /chat is indexed.
 * Crawl/share tags always point at apex /chat; favicons stay on the chat subdomain
 * (apex /favicon* is the calendar Pages app).
 */
const baseMetadata: Metadata = {
  metadataBase: new URL(APEX_ORIGIN),
  title: {
    default: CHAT_SEO_TITLE,
    template: "%s",
  },
  applicationName: "Bila UiTM Cuti Chat",
  other: {
    site_name: "Bila UiTM Cuti Chat",
  },
  description: CHAT_SEO_DESCRIPTION,
  keywords: [
    "UiTM",
    "chat",
    "AI",
    "academic calendar",
    "kalendar akademik",
    "Kalendar Akademik UiTM",
    "pendaftaran UiTM",
    "peperiksaan UiTM",
    "Bila UiTM Cuti",
    "cuti UiTM",
    "UiTM Assistant",
    "AI Chat UiTM",
    "Bila UiTM Cuti Chat",
  ],
  generator: "Next.js",
  authors: [{ name: "Bila UiTM Cuti", url: APEX_ORIGIN }],
  creator: "Bila UiTM Cuti",
  category: "education",
  alternates: {
    canonical: CHAT_SHARE_URL,
  },
  openGraph: {
    siteName: "Bila UiTM Cuti Chat",
    title: CHAT_SEO_TITLE,
    description: CHAT_SEO_DESCRIPTION,
    type: "website",
    url: CHAT_SHARE_URL,
    locale: "ms_MY",
    images: [
      {
        url: CHAT_OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: CHAT_SEO_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: CHAT_SEO_TITLE,
    description: CHAT_SEO_DESCRIPTION,
    images: [CHAT_OG_IMAGE_URL],
  },
  icons: {
    icon: [
      { url: `${SITE_ORIGIN}/favicon-16x16.png`, sizes: "16x16", type: "image/png" },
      { url: `${SITE_ORIGIN}/favicon-32x32.png`, sizes: "32x32", type: "image/png" },
      { url: `${SITE_ORIGIN}/favicon.ico` },
    ],
    apple: `${SITE_ORIGIN}/apple-touch-icon.png`,
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  const allowIndex = shouldAllowSearchIndexing(host);

  return {
    ...baseMetadata,
    robots: {
      index: allowIndex,
      follow: allowIndex,
      googleBot: {
        index: allowIndex,
        follow: allowIndex,
        ...(allowIndex
          ? {
              "max-video-preview": -1,
              "max-image-preview": "large" as const,
              "max-snippet": -1,
            }
          : {}),
      },
    },
  };
}

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  minimumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1a1a" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(GeistSans.variable, GeistMono.variable, "font-sans")}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta
          name="theme-color"
          content="#ffffff"
          media="(prefers-color-scheme: light)"
        />
        <meta
          name="theme-color"
          content="#1a1a1a"
          media="(prefers-color-scheme: dark)"
        />
        {/* Turnstile api.js loads only after composer focus/send — no eager preconnect. */}
        <meta name="application-name" content="Bila UiTM Cuti Chat" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": `${APEX_ORIGIN}/#organization`,
                  name: "Bila UiTM Cuti",
                  url: APEX_ORIGIN,
                },
                {
                  "@type": "WebSite",
                  "@id": `${APEX_ORIGIN}/#website`,
                  url: APEX_ORIGIN,
                  name: "Bila UiTM Cuti",
                  description: CHAT_SEO_DESCRIPTION,
                  publisher: { "@id": `${APEX_ORIGIN}/#organization` },
                  inLanguage: ["ms-MY", "en"],
                },
              ],
            }),
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('theme') || 'system';
                  function resolveTheme(stored) {
                    if (stored === 'dark' || stored === 'light') return stored;
                    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                  }
                  var resolvedTheme = resolveTheme(theme);
                  var root = document.documentElement;
                  root.classList.remove('dark', 'light');
                  root.classList.add(resolvedTheme);
                  root.style.colorScheme = resolvedTheme;
                  root.style.backgroundColor = resolvedTheme === 'dark' ? 'oklch(0.145 0 0)' : 'oklch(1 0 0)';
                } catch (e) {
                  document.documentElement.classList.add('light');
                  document.documentElement.style.backgroundColor = 'oklch(1 0 0)';
                }
              })();
            `,
          }}
        />
      </head>
      <body className={`${GeistSans.className} antialiased`} suppressHydrationWarning>
        <VersionBanner />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem={true}
          storageKey="theme"
          disableTransitionOnChange={true}
        >
          <ThemeShortcut />
          <TooltipProvider delay={300}>
            <TurnstileSiteKeyProvider initialSiteKey={getTurnstileSiteKey()}>
              <PageSeoBlock
                heading={CHAT_SEO_TITLE}
                description={CHAT_SEO_DESCRIPTION}
                url={CHAT_SHARE_URL}
                breadcrumbs={[{ name: "Chat", item: CHAT_SHARE_URL }]}
              />
              <ChatCalendarBootstrap />
              {children}
            </TurnstileSiteKeyProvider>
          </TooltipProvider>
        </ThemeProvider>
        <Suspense fallback={null}>
          <ZarazPageView />
        </Suspense>
      </body>
    </html>
  );
}
