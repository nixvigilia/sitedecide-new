import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Lexend } from "next/font/google";

import { AppToaster } from "@/components/ui/toaster";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const lexend = Lexend({
  variable: "--font-lexend",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const siteDescription =
  "SiteDecide is a business location intelligence platform that helps entrepreneurs and business owners evaluate a potential location.";

export const metadata: Metadata = {
  title: "SiteDecide - Business Location Intelligence Platform",
  description: siteDescription,
  robots: "index, follow",
  metadataBase: new URL("https://sitedecide.com/"),
  alternates: {
    canonical: "https://sitedecide.com/",
  },
  openGraph: {
    title: "SiteDecide - Business Location Intelligence Platform",
    description: siteDescription,
    url: "https://sitedecide.com/",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SiteDecide - Business Location Intelligence Platform",
    description: siteDescription,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable} ${lexend.variable}`}>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-surface font-sans text-body-md text-ink antialiased selection:bg-brand/15 selection:text-ink">
        {children}
        <AppToaster />
      </body>
    </html>
  );
}
