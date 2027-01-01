import type { Metadata, Viewport } from "next";
import { Inter, Old_Standard_TT } from "next/font/google";
import { SITE } from "@/content/site";
import "./globals.css";

// the sentence over the blob, and what the blob says back
const display = Old_Standard_TT({
  weight: "400",
  variable: "--font-display",
  subsets: ["latin"],
});

// Apple devices use their own system font; everyone else gets Inter, its closest
// relative. Not preloaded, so a Mac or an iPhone never downloads it.
const body = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  preload: false,
});

// set NEXT_PUBLIC_SITE_URL to the real domain once it exists; Vercel's own URL is used until then
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: SITE.title,
  description: SITE.description,
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: SITE.title,
    description: SITE.description,
    images: [{ url: "/share.jpg", width: 1200, height: 630, alt: "A grey sphere on black with the line: explore my projects, experience or know more about me." }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.title,
    description: SITE.description,
    images: ["/share.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
