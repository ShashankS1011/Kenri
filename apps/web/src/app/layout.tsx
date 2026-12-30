import type { Metadata } from "next";
import { workspaceKey } from "../lib/cloud-programs";
import { DEFAULT_LOCALE, getLocaleDirection } from "../lib/i18n";
import { LocaleProvider } from "./locale-provider";
import { SiteFooter, SiteHeader } from "./site-chrome";
import { ServiceWorkerRegistrar } from "./sw-register";
import "./globals.css";

const title = "Kenri | Find public benefits and support";
const description =
  "Find public benefits by country and need, check eligibility privately, and follow official guidance.";
const previewImage = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "Kenri: find public benefits and support",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://kenri-sr.vercel.app"),
  title,
  description,
  openGraph: {
    type: "website",
    siteName: "Kenri",
    title,
    description,
    images: [previewImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [previewImage],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const defaultDir = getLocaleDirection(DEFAULT_LOCALE);
  const showWorkspace = Boolean(workspaceKey);

  return (
    <html
      lang={DEFAULT_LOCALE}
      dir={defaultDir}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <meta
          httpEquiv="Content-Security-Policy"
          content={`default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; connect-src 'self' https://generativelanguage.googleapis.com https://api.openai.com https://api.anthropic.com; img-src 'self' data:; object-src 'none'; worker-src 'self'; media-src 'self' blob:; base-uri 'none'; form-action 'none';`}
        />
        <link rel="manifest" href="/manifest.webmanifest" />
        <script src="/locale-bootstrap.js" />
        <script src="/kenri-wasm-runtime.js" />
      </head>
      <body>
        <LocaleProvider>
          <SiteHeader showWorkspace={showWorkspace} />
          {children}
          <ServiceWorkerRegistrar />
          <SiteFooter showWorkspace={showWorkspace} />
        </LocaleProvider>
      </body>
    </html>
  );
}