import type { Metadata } from "next";
import {
  Inter,
  JetBrains_Mono,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const siteDescription =
  "SiteDecide helps businesses evaluate potential locations through geographic data, interactive maps, and location analytics. Our business location intelligence platform is currently under development.";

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
    <html
      lang="en"
      className={`dark ${inter.variable} ${jetbrainsMono.variable} ${spaceGrotesk.variable}`}
    >
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-surface-canvas font-body-md text-body-md text-text-primary antialiased selection:bg-primary-container selection:text-surface-canvas">
        {children}
      </body>
    </html>
  );
}
