import { GeospatialPreviewCard } from "@/components/landing/geospatial-preview-card";
import { NotifyForm } from "@/components/landing/notify-form";
import { StatusPill } from "@/components/landing/status-pill";
import Image from "next/image";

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
      <header className="fixed top-0 left-0 right-0 z-50 bg-surface-canvas/90 backdrop-blur-md border-b border-border-subtle">
        <div className="h-16 w-full max-w-7xl mx-auto px-margin-desktop flex items-center justify-between gap-space-lg">
          <div className="inline-flex items-center gap-space-xs">
            <Image
              alt=""
              className="h-8 w-8 shrink-0 rounded-lg"
              height={32}
              priority
              src="/sitedecide-logo.png"
              width={32}
            />
            <span className="font-headline-sm text-headline-sm text-text-primary tracking-tight font-semibold drop-shadow-[0_0_8px_rgba(0,229,255,0.2)]">
              SiteDecide
            </span>
          </div>
          <StatusPill label="Under Development" />
        </div>
      </header>

      <main className="w-full pt-16 bg-surface-canvas min-h-[calc(100vh-16rem)]">
        <script
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
          type="application/ld+json"
        />
        <div className="relative min-h-[calc(100vh-8rem)] flex items-center justify-center py-space-3xl px-margin-desktop overflow-hidden">
          <div
            className="absolute inset-0 pointer-events-none opacity-25"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, #38bdf8 1px, transparent 0)",
              backgroundSize: "28px 28px",
            }}
          />
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-primary-container/10 blur-[100px] pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-secondary-container/10 blur-[100px] pointer-events-none" />

          <div className="relative w-full max-w-3xl mx-auto flex flex-col items-center text-center gap-space-xl">
            <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-[#111927] border border-[#222F46] shadow-sm">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              </span>
              <span className="font-data-mono-sm text-data-mono-sm text-cyan-300 font-medium tracking-tight">
                Coming Soon • Platform Under Development
              </span>
            </div>

            <div className="flex flex-col gap-space-sm items-center">
              <span className="font-data-mono-sm text-data-mono-sm uppercase tracking-widest text-[#00E5FF] font-semibold drop-shadow-[0_0_12px_rgba(0,229,255,0.4)]">
                Find Your Perfect Business Location
              </span>
              <h1 className="font-headline-xl text-headline-xl text-[#F8FAFC] tracking-tight font-bold max-w-2xl">
                We&apos;re Building Something Better.
              </h1>
              <p className="font-body-lg text-body-lg text-text-secondary max-w-2xl leading-relaxed pt-space-xs">
                SiteDecide is currently under development. We are engineering a
                next-generation platform for rigorous spatial decision-making.
              </p>
            </div>

            <GeospatialPreviewCard />

            <p className="font-body-md text-body-md text-text-secondary max-w-xl leading-relaxed">
              SiteDecide is a business location intelligence platform designed
              to help entrepreneurs and businesses evaluate potential commercial
              locations using geographic data, interactive maps, location
              analytics, and AI-assisted insights.
            </p>

            <NotifyForm />
          </div>
        </div>
      </main>

      <footer className="w-full bg-[#0A0E17] border-t border-border-subtle">
        <div className="max-w-7xl mx-auto px-margin-desktop py-space-xl flex flex-col sm:flex-row items-center justify-between gap-space-md font-body-sm text-body-sm text-text-muted">
          <p>© SiteDecide. All rights reserved.</p>
          <a
            className="font-data-mono-sm text-data-mono-sm text-secondary hover:text-primary-container transition-colors"
            href="https://sitedecide.com/"
          >
            https://sitedecide.com/
          </a>
        </div>
      </footer>
    </>
  );
}
