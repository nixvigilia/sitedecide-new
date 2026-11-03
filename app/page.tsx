import { GeospatialPreviewCard } from "@/components/landing/geospatial-preview-card";
import { NotifyForm } from "@/components/landing/notify-form";
import { StatusPill } from "@/components/landing/status-pill";
import Image from "next/image";
import Link from "next/link";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://sitedecide.com/#organization",
      name: "SiteDecide",
      url: "https://sitedecide.com/",
      description:
        "SiteDecide is a business location intelligence platform designed to help entrepreneurs and businesses evaluate potential commercial locations using geographic data, interactive maps, location analytics, and AI-assisted insights.",
    },
    {
      "@type": "WebSite",
      "@id": "https://sitedecide.com/#website",
      url: "https://sitedecide.com/",
      name: "SiteDecide - Business Location Intelligence Platform",
      publisher: { "@id": "https://sitedecide.com/#organization" },
    },
  ],
};

export default function Home() {
  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-b border-primary/6 shadow-level-1">
        <div className="h-16 w-full max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              alt="SiteDecide Logo"
              className="h-8 w-auto object-contain"
              height={32}
              priority
              src="/sitedecide-logo.png"
              width={32}
            />
            <span className="font-headline-sm text-lg font-bold text-primary tracking-tight">
              SiteDecide
            </span>
          </div>
          <StatusPill label="In Active Development" />
        </div>
      </header>

      <main className="w-full pt-16 bg-white min-h-[calc(100vh-14rem)]">
        <script
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
          type="application/ld+json"
        />
        <div className="relative min-h-[calc(100vh-8rem)] flex items-center justify-center py-16 px-4 sm:px-6 overflow-hidden bg-gradient-to-b from-surface-container-low via-white to-white">
          <div className="absolute top-0 inset-x-0 h-96 bg-[radial-gradient(#c6e7ff_1px,transparent_1px)] [background-size:24px_24px] opacity-50 pointer-events-none" />
          <div className="absolute -top-16 -right-16 w-80 h-80 rounded-full bg-secondary-fixed/70 blur-3xl pointer-events-none" />
          <div className="absolute top-48 -left-16 w-80 h-80 rounded-full bg-tertiary-fixed/50 blur-3xl pointer-events-none" />

          <div className="relative w-full max-w-3xl mx-auto flex flex-col items-center text-center gap-8">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary-fixed/80 border border-secondary/15 shadow-level-1">
              <span className="h-2 w-2 rounded-full bg-sky animate-pulse" />
              <span className="text-xs font-semibold text-on-secondary-container tracking-wide">
                Coming Soon • Crafting a simpler way to pick your business spot
              </span>
            </div>

            <div className="flex flex-col gap-3 items-center max-w-2xl">
              <span className="text-xs uppercase tracking-widest font-bold text-sky">
                Find Your Perfect Business Location
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-headline-xl font-bold text-primary tracking-tight leading-tight">
                We&apos;re Building Something Better.
              </h1>
              <p className="text-base sm:text-lg text-slate leading-relaxed max-w-xl">
                Opening a café, retail shop, or studio? SiteDecide gives
                entrepreneurs clear, friendly neighborhood insights so you can
                pick your dream commercial location with confidence.
              </p>
            </div>

            <GeospatialPreviewCard />

            <p className="text-sm text-slate max-w-xl leading-relaxed">
              SiteDecide is a business location intelligence platform designed
              to help entrepreneurs and businesses evaluate potential commercial
              locations using geographic data, interactive maps, location
              analytics, and AI-assisted insights.
            </p>

            <NotifyForm />
          </div>
        </div>
      </main>

      <footer className="w-full bg-white border-t border-primary/6">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate">
          <p>© SiteDecide. All rights reserved.</p>
          <nav className="flex items-center gap-4">
            <Link
              className="font-medium text-primary/80 hover:text-sky transition-colors"
              href="/terms"
            >
              Terms of Use
            </Link>
            <Link
              className="font-medium text-primary/80 hover:text-sky transition-colors"
              href="/privacy"
            >
              Privacy Policy
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
