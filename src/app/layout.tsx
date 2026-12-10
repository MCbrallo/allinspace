import type { Metadata, Viewport } from "next";
import { Inter, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import AuthProvider from "@/components/AuthProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import ConsentBanner from "@/components/ConsentBanner";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: 'swap',
});

const newsreader = Cormorant_Garamond({
  variable: "--font-newsreader",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: 'swap',
});

// Hosts that may render this app. Set NEXT_PUBLIC_SITE_URL in production so
// `metadataBase` resolves Open Graph URLs and the canonical correctly. The
// value is sanitised in lib/siteUrl: a trailing newline in the production
// environment once corrupted the canonical tags, robots and the JSON-LD on
// all 208 country pages.
import { SITE_URL } from '@/lib/siteUrl';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ALL IN SPACE · Space Intelligence",
    template: "%s · ALL IN SPACE",
  },
  description: "Space intelligence on one interactive globe: live satellites, the global space industry, country capability and launch briefings.",
  applicationName: "ALL IN SPACE",
  keywords: [
    "space intelligence", "satellite tracking", "space industry",
    "earth observation", "space policy", "space budgets",
    "jurisdiction comparator", "launch briefings",
  ],
  authors: [{ name: "ALL IN SPACE" }],
  // No root-level canonical: pages declare their own. A root alternates
  // entry is inherited by every page that does not override it, which made
  // /sources and /jurisdiction canonicalize to the homepage.
  openGraph: {
    type: "website",
    siteName: "ALL IN SPACE",
    title: "ALL IN SPACE · Space Intelligence",
    description: "Live satellites, the global space industry, country capability and launch briefings on one interactive globe.",
    url: "/",
    locale: "en_US",
    images: [
      { url: "/og-default.png", width: 1200, height: 630, alt: "ALL IN SPACE" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ALL IN SPACE · Space Intelligence",
    description: "Live satellites, the global space industry, country capability and launch briefings on one interactive globe.",
    images: ["/og-default.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', type: 'image/x-icon' },
    ],
    shortcut: '/favicon.svg',
    apple: '/favicon.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    /* Font variables live on <html> (:root) so Tailwind's @theme
       --font-sans/--font-serif (which resolve var(--font-inter) at :root)
       are non-empty on the public pages, not just inside <body>. */
    <html lang="en" className={`${inter.variable} ${newsreader.variable}`} suppressHydrationWarning>
      <head>
        {/* The theme, before the first paint.

            It is stored in localStorage under `ws-prefs` and applied by the
            workspace store, which means: render light, hydrate, run an
            effect to read storage, run another effect to set the attribute.
            Two effects deep. So every hard navigation flashed a white
            screen at anyone using the dark theme · and `explore/loading.tsx`
            made it worse by keying its own background off
            `prefers-color-scheme`, a completely different signal, so the
            loader could be dark while the app came up light.

            This is the standard blocking snippet: it runs before anything
            paints, reads the same key the store reads, and writes the same
            attribute the store writes. The store still owns the value; this
            only stops the gap between load and hydration being visible. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=JSON.parse(localStorage.getItem('ws-prefs')||'{}');`
              + `if(p.theme==='dark'||p.theme==='light'){document.documentElement.dataset.theme=p.theme;}}catch(e){}})();`,
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className={`${inter.variable} ${newsreader.variable} antialiased`}
        style={{
          height: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          /* background and color are themed in globals.css · an inline
             style here would outrank the dark rule. */
          WebkitFontSmoothing: 'antialiased',
          overflow: 'hidden'
        }}
      >
        <AuthProvider>
          <LanguageProvider>
            <GoogleAnalytics />
            <ConsentBanner />
            <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {children}
            </main>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
