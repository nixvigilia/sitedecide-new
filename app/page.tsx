import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { AnalyzeAddressForm } from "@/components/landing/analyze-address-form";
import { CategoryMarquee } from "@/components/landing/category-marquee";
import { FaqList } from "@/components/landing/faq-list";
import { LandingMotion } from "@/components/landing/landing-motion";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { WorkspacePreview } from "@/components/landing/workspace-preview";

const siteUrl = "https://sitedecide.com/";
const pageTitle = "SiteDecide — Business Location Analysis";
const pageDescription =
  "Explore any address, review nearby businesses and published demographics, and understand access before you commit to a commercial site.";

export const metadata: Metadata = {
  title: { absolute: pageTitle },
  description: pageDescription,
  alternates: { canonical: siteUrl },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: siteUrl,
    type: "website",
    siteName: "SiteDecide",
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://sitedecide.com/#organization",
      name: "SiteDecide",
      url: siteUrl,
      email: "hello@sitedecide.com",
      description:
        "SiteDecide is a global business location intelligence platform. It helps entrepreneurs and business owners evaluate whether a location is suitable for the business they want to run.",
    },
    {
      "@type": "WebSite",
      "@id": "https://sitedecide.com/#website",
      url: siteUrl,
      name: "SiteDecide",
      description: pageDescription,
      publisher: { "@id": "https://sitedecide.com/#organization" },
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://sitedecide.com/#software",
      name: "SiteDecide",
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Business location intelligence",
      operatingSystem: "Web",
      url: siteUrl,
      description:
        "SiteDecide helps entrepreneurs and business owners evaluate a potential business location by mapping surroundings, nearby businesses, accessibility, and published demographic context.",
      provider: { "@id": "https://sitedecide.com/#organization" },
    },
  ],
};

const bentoCatchments = [
  { label: "Walking", value: "10 min" },
  { label: "Driving", value: "10 min" },
  { label: "Cycling", value: "On request" },
] as const;

const comparisons = [
  { place: "Address A · same business", stance: "Worth considering — demand is not established", reach: "10-min walk", featured: true },
  { place: "Address B · same business", stance: "Serious risks in the available evidence", reach: "10-min drive", featured: false },
  { place: "Address C · same business", stance: "Save another location to compare", reach: "Ask in chat", featured: false },
] as const;

const features = [
  {
    icon: "description",
    title: "Your location report",
    text: "See what the available information shows, what it suggests, and what it cannot establish.",
  },
  {
    icon: "directions_walk",
    title: "How accessible the location is",
    text: "See how far people can travel on foot or by car within a selected time. The usual view is 10 minutes. Cycling is available when you ask.",
  },
  {
    icon: "groups",
    title: "Population and household data",
    text: "Explore available population information, including its source, year, and geographic coverage. What is available depends on the location and country.",
  },
  {
    icon: "store",
    title: "Competitors nearby",
    text: "See nearby competitors by name and distance, kept separate from businesses that only offer something similar.",
  },
  {
    icon: "receipt_long",
    title: "A report you can print",
    text: "Save the report and open the browser print dialog. The print layout can include a map image.",
  },
  {
    icon: "flood",
    title: "Changes and developments nearby",
    text: "Planned projects stay separate from work already underway. Hazard notes say which area they cover.",
  },
] as const;

const steps = [
  {
    number: "01",
    title: "Choose a location",
    text: "Pick a country and a business, then search for an address, neighborhood, or landmark. The location stays put until you move it on the map.",
  },
  {
    number: "02",
    title: "See the surrounding area",
    text: "The analysis names competitors, places that might bring people past, transit, travel time, available population data, nearby change, and hazard notes for that address.",
  },
  {
    number: "03",
    title: "Read the report",
    text: "See what looks favorable, what raises concern, and what the available information cannot establish. Compare two or three saved places for the same business.",
  },
] as const;

const outcomes = [
  {
    title: "One address",
    text: "Choose a location and see who is around it.",
    points: ["Search any address", "Your business type stays with the chat", "The assistant cannot move the location"],
    cta: "Choose a location",
    href: "/dashboard/chat",
    featured: false,
  },
  {
    title: "The report",
    text: "A reading of that location, ready to reopen.",
    points: [
      "What we think about this location",
      "Advantages, challenges, and open questions",
      "Map of competitors and the walking area",
      "Print or save as PDF",
      "Private to your account",
    ],
    cta: "Analyze a location",
    href: "/dashboard/chat",
    featured: true,
  },
  {
    title: "Saved places",
    text: "Compare locations for the same business.",
    points: ["Save when you ask", "Reopen from the dashboard", "Compare two or three places", "Each report keeps its own location"],
    cta: "Open saved analyses",
    href: "/dashboard/analyses",
    featured: false,
  },
] as const;

const faqs = [
  {
    question: "What is SiteDecide?",
    answer:
      "SiteDecide helps business owners check whether a location could work for the business they want to run. It shows the surrounding area, nearby businesses, how people can get there, and population data where it is published.",
  },
  {
    question: "How does location analysis work?",
    answer:
      "You choose a location and describe your business. SiteDecide gathers nearby businesses, travel times, and published demographic information, then explains what that information means. It separates what is known from what is still uncertain. It does not promise a complete picture of every location.",
  },
  {
    question: "What types of businesses can I analyze?",
    answer:
      "You can analyze a location for a wide range of location-dependent businesses, including healthcare, beauty, education, fitness, professional services, hospitality, food, retail, and other categories. The category you select is a starting point. You can describe how that specific business works.",
  },
  {
    question: "Can I analyze locations in different countries?",
    answer:
      "Yes. You choose a country and search for a location there. Map detail depends on the map data available for that place. Demographic figures are not a single live dataset: locations in the United States can use U.S. Census Bureau data, and other countries are researched from published web pages. Each figure is presented with its source.",
  },
  {
    question: "Does SiteDecide guarantee business success?",
    answer:
      "No. SiteDecide does not guarantee that a location or a business will succeed. Maps, nearby businesses, travel estimates, demographic research, and written commentary can be incomplete or wrong. They explain what the available information can and cannot establish.",
  },
] as const;

export default function Home() {
  return (
    <div className="bg-[#0f172a] font-[family-name:var(--font-lexend)] text-[#f8fafc] selection:bg-[#3b66f5] selection:text-[#ffffff]">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-[#3b66f5] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#ffffff]"
        href="#main"
      >
        Skip to content
      </a>
      <SiteHeader />
      <LandingMotion>
      <main className="min-h-screen w-full bg-[#0f172a] pt-20" id="main">
        <script dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} type="application/ld+json" />

        <section className="relative w-full scroll-mt-24 overflow-hidden bg-[#0f172a] pt-16 pb-24 sm:pt-24" id="overview">
          <div className="pointer-events-none absolute -top-40 left-1/2 h-[550px] w-[1100px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-[#3b66f5]/20 via-[#3b66f5]/15 to-transparent blur-[110px]" />
          <div className="pointer-events-none absolute top-1/3 -left-32 h-[400px] w-[600px] rounded-full bg-[#3b66f5]/10 blur-[130px]" />
          <div className="pointer-events-none absolute -right-20 bottom-10 h-[500px] w-[500px] rounded-full bg-[#3b66f5]/10 blur-[120px]" />
          <div className="relative mx-auto flex w-full max-w-[1240px] flex-col items-center px-5 text-center sm:px-8">
            <h1
              className="max-w-4xl text-[36px] leading-[44px] font-bold tracking-[-0.02em] text-[#f8fafc] sm:text-[56px] sm:leading-[64px] sm:tracking-[-0.03em]"
              data-reveal="load"
            >
              Is this the right location{" "}
              <span className="mx-1 inline-flex -rotate-1 items-center rounded-full bg-[#3b66f5] px-4 py-0.5 align-middle text-[0.72em] leading-normal font-bold text-[#ffffff] shadow-md">
                for your business?
              </span>
            </h1>
            <p className="mt-6 max-w-2xl text-[16px] leading-[26px] text-[#cbd5e1]" data-reveal="load">
              Find out what&apos;s around a location, how accessible it is, and whether the area could work for your business before you commit.
            </p>
            <div className="relative z-20 mt-10 flex w-full justify-center" data-reveal="load" id="analyze">
              <AnalyzeAddressForm />
            </div>
            <WorkspacePreview />
          </div>
        </section>

        <section className="w-full overflow-hidden bg-[#020617] py-10">
          <p className="mb-6 px-5 text-center text-[13px] leading-[18px] font-semibold tracking-[0.08em] text-[#cbd5e1] uppercase">
            Built for businesses where location matters
          </p>
          <CategoryMarquee />
        </section>

        <section className="w-full bg-[#e8edf2] py-24 text-[#0f172a]" id="features">
          <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
            <div className="mx-auto mb-16 max-w-3xl text-center" data-reveal="scroll">
              <div className="mb-2 inline-flex items-center gap-1 text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#64748b] uppercase">
                Your location report
              </div>
              <h2 className="text-[28px] leading-9 font-bold tracking-[-0.02em] text-[#0f172a] sm:text-[40px] sm:leading-[48px] sm:tracking-[-0.025em]">
                Understand the area around{" "}
                <span className="mx-1 inline-block rounded-full bg-[#3b66f5] px-4 py-0.5 font-bold text-[#ffffff] shadow-sm">
                  your business
                </span>
              </h2>
              <p className="mt-4 text-[16px] leading-[26px] text-[#475569]">
                Choose an address to explore nearby businesses, competitors, travel times, and available population data. Everything is organized into a report you can review and save.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div
                className="flex flex-col justify-between rounded-[2rem] bg-white p-8 shadow-[0_10px_35px_rgba(0,0,0,0.04)] lg:col-span-7 sm:p-10"
                data-reveal="scroll"
              >
                <div>
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#e8eeff] px-4 py-1 text-[13px] leading-[18px] font-semibold text-[#1d3bbd]">
                    <span className="material-symbols-outlined text-[16px]">touch_app</span>
                    <span>Point and read</span>
                  </div>
                  <h3 className="text-[28px] leading-9 font-bold tracking-[-0.015em] text-[#0f172a]">
                    See what&apos;s within walking or driving distance
                  </h3>
                  <p className="mt-2 max-w-lg text-[14px] leading-[22px] text-[#475569]">
                    Explore places people can reach within 10 minutes on foot or by car. You can also request different travel times or cycling routes.
                  </p>
                </div>
                <div className="mt-10 rounded-2xl bg-[#f1f5f9] p-4">
                  <div className="flex items-center justify-between gap-3 border-b border-[#e2e8f0] pb-2">
                    <span className="text-[13px] leading-[18px] font-semibold text-[#0f172a]">How far people can travel</span>
                    <span className="text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#3b66f5]">DEFAULT 10 MIN</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                    {bentoCatchments.map((item) => (
                      <div className="rounded-2xl bg-white p-2 shadow-sm" key={item.label}>
                        <span className="block text-[12px] leading-[18px] text-[#64748b]">{item.label}</span>
                        <span className="text-[20px] leading-7 font-bold text-[#0f172a]">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div
                className="flex h-full flex-col justify-between rounded-[2rem] bg-[#0f172a] p-8 text-white shadow-xl lg:col-span-5 sm:p-10"
                data-reveal="scroll"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#3b66f5] uppercase">The report</span>
                    <span className="material-symbols-outlined text-[20px] text-[#3b66f5]">menu_book</span>
                  </div>
                  <div className="mt-6">
                    <h3 className="text-[28px] leading-9 font-bold text-white sm:text-[32px] sm:leading-10">Is this location right for your business?</h3>
                    <p className="mt-2 text-[14px] leading-[22px] text-[#cbd5e1]">Here&apos;s what you need to know before deciding:</p>
                  </div>
                </div>
                <div className="mt-8">
                  <ul className="space-y-3 text-[14px] leading-[22px] font-semibold text-[#f8fafc]">
                    {[
                      ["thumb_up", "What's good about this location"],
                      ["priority_high", "Possible challenges"],
                      ["fact_check", "What remains uncertain"],
                    ].map(([icon, label]) => (
                      <li className="flex items-center gap-2" key={label}>
                        <span className="material-symbols-outlined text-[18px] text-[#3b66f5]">{icon}</span>
                        <span>{label}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    className="mt-6 inline-flex items-center gap-1 text-[13px] leading-[18px] font-semibold text-[#3b66f5] hover:underline"
                    href="/dashboard/chat"
                  >
                    <span>Start an analysis</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </Link>
                </div>
              </div>

              <div
                className="flex flex-col justify-between rounded-[2rem] bg-white p-8 shadow-[0_10px_35px_rgba(0,0,0,0.04)] lg:col-span-5 sm:p-10"
                data-reveal="scroll"
              >
                <div>
                  <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-[#e8edf2] text-[#0f172a]">
                    <span className="material-symbols-outlined text-[20px]">radar</span>
                  </div>
                  <h3 className="text-[28px] leading-9 font-bold text-[#0f172a]">Know who&apos;s already doing business nearby</h3>
                  <p className="mt-2 text-[14px] leading-[22px] text-[#475569]">
                    See nearby competitors on the map, including their names and distances. We distinguish direct competitors from businesses offering similar products or services.
                  </p>
                </div>
                <ul className="mt-6 space-y-3 text-[13px] leading-[18px] font-semibold text-[#0f172a]">
                  {["Nearest places, with distance", "Counts at 500 m, 1 km, and 3 km", "Not every listing is an active or busy business"].map((item) => (
                    <li className="flex items-start gap-2" key={item}>
                      <span className="material-symbols-outlined text-[18px] text-[#3b66f5]">check_circle</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className="flex flex-col justify-between rounded-[2rem] bg-white p-8 shadow-[0_10px_35px_rgba(0,0,0,0.04)] lg:col-span-7 sm:p-10"
                data-reveal="scroll"
              >
                <div>
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#f1f5f9] px-4 py-1 text-[13px] leading-[18px] font-semibold text-[#334155]">
                    <span className="material-symbols-outlined text-[16px]">compare_arrows</span>
                    <span>Saved places</span>
                  </div>
                  <h3 className="text-[28px] leading-9 font-bold text-[#0f172a]">Compare different locations for the same business</h3>
                  <p className="mt-2 text-[14px] leading-[22px] text-[#475569]">
                    Considering multiple places for your next café, shop, or restaurant? Save their analyses and compare what each location offers, including potential advantages and challenges.
                  </p>
                </div>
                <div className="mt-6 overflow-hidden rounded-2xl bg-[#f8fafc]">
                  <div className="flex items-center justify-between border-b border-[#e2e8f0] p-3 text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#64748b]">
                    <span>SAVED REPORT</span>
                    <span>REACH</span>
                  </div>
                  {comparisons.map((row) => (
                    <div
                      className={`flex items-center justify-between gap-4 border-b border-[#e2e8f0] p-3 last:border-b-0 ${
                        row.featured ? "bg-[#e8eeff]" : ""
                      }`}
                      key={row.place}
                    >
                      <div className="min-w-0">
                        <p className={`truncate text-[13px] leading-[18px] ${row.featured ? "font-bold text-[#0f172a]" : "text-[#475569]"}`}>
                          {row.place}
                        </p>
                        <p className={`text-[12px] leading-[18px] ${row.featured ? "font-semibold text-[#1d3bbd]" : "text-[#64748b]"}`}>
                          {row.stance}
                        </p>
                      </div>
                      <span className="shrink-0 text-[13px] leading-[18px] font-semibold text-[#0f172a]">{row.reach}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="w-full bg-[#e8edf2] pb-24">
          <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
            <div className="relative h-[380px] overflow-hidden rounded-[2rem] shadow-2xl" data-reveal="scroll">
              <Image
                alt="A business location on the map with nearby places and a walking area"
                className="object-cover object-center"
                fill
                sizes="(min-width: 1240px) 1176px, 100vw"
                src="/sitedecide-team-meeting.jpg"
              />
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#0f172a]/90 via-[#0f172a]/20 to-transparent p-6 sm:p-10">
                <span className="mb-1 text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#3b66f5] uppercase">On the map</span>
                <h3 className="max-w-3xl text-[28px] leading-9 font-bold tracking-tight text-[#f8fafc] sm:text-[40px] sm:leading-[48px]">
                  Your location, nearby businesses, and a walking area when one is available.
                </h3>
              </div>
            </div>
          </div>
        </section>

        <section className="w-full bg-[#e8edf2] pb-24 text-[#0f172a]">
          <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
            <div className="mx-auto mb-16 max-w-2xl text-center" data-reveal="scroll">
              <h2 className="text-[28px] leading-9 font-bold tracking-tight text-[#0f172a] sm:text-[40px] sm:leading-[48px]">
                What a location analysis covers
              </h2>
              <p className="mt-2 text-[14px] leading-[22px] text-[#475569]">
                Nearby competitors, how people can get there, available population data, changes nearby, and a report you can save.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <div
                  className="rounded-[2rem] bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                  data-reveal="scroll"
                  key={feature.title}
                >
                  <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-[#e8eeff] text-[#3b66f5]">
                    <span className="material-symbols-outlined text-[26px]">{feature.icon}</span>
                  </div>
                  <h3 className="text-[20px] leading-7 font-bold text-[#0f172a]">{feature.title}</h3>
                  <p className="mt-1 text-[14px] leading-[22px] text-[#475569]">{feature.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="w-full scroll-mt-24 border-t border-[#cbd5e1] bg-[#e2e8f0] py-24 text-[#0f172a]" id="how-it-works">
          <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
            <div className="mx-auto mb-16 max-w-xl text-center" data-reveal="scroll">
              <span className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#64748b] uppercase">How it works</span>
              <h2 className="mt-1 text-[28px] leading-9 font-bold tracking-tight text-[#0f172a] sm:text-[40px] sm:leading-[48px]">
                From a street address to a report you can check.
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
              {steps.map((step) => (
                <div className="space-y-4" data-reveal="scroll" key={step.number}>
                  <span className="text-[40px] leading-[48px] font-bold text-[#3b66f5]">{step.number}</span>
                  <h3 className="text-[20px] leading-7 font-bold text-[#0f172a]">{step.title}</h3>
                  <p className="text-[14px] leading-[22px] text-[#475569]">{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="relative w-full overflow-hidden bg-[#0f172a] py-24 text-[#f8fafc]">
          <div className="pointer-events-none absolute -bottom-40 left-1/2 h-[600px] w-[1200px] -translate-x-1/2 rounded-full bg-gradient-to-t from-[#3b66f5]/10 via-[#3b66f5]/15 to-transparent blur-[120px]" />
          <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
            <div className="mx-auto mb-16 max-w-2xl text-center" data-reveal="scroll">
              <span className="mb-1 inline-block text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#3b66f5] uppercase">
                What you leave with
              </span>
              <h2 className="text-[28px] leading-9 font-bold tracking-tight sm:text-[40px] sm:leading-[48px]">
                One workflow{" "}
                <span className="mx-1 inline-block rounded-full bg-[#3b66f5] px-4 py-0.5 font-bold text-[#ffffff] shadow-sm">
                  for any address
                </span>
              </h2>
              <p className="mt-2 text-[14px] leading-[22px] text-[#cbd5e1]">
                Choose a location, read the report, and save the places you still want to compare.
              </p>
            </div>
            <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
              {outcomes.map((plan) => (
                <div
                  className={`flex flex-col justify-between rounded-[2rem] p-8 sm:p-10 ${
                    plan.featured
                      ? "relative bg-[#334155] shadow-2xl ring-1 ring-[#3b66f5]/40 lg:-mt-2"
                      : "bg-[#1e293b] shadow-md"
                  }`}
                  data-reveal="scroll"
                  key={plan.title}
                >
                  <div>
                    <h3 className="flex items-center gap-2 text-[20px] leading-7 font-bold text-[#f8fafc]">
                      {plan.title}
                      {plan.featured ? <span className="size-2 rounded-full bg-[#3b66f5]" /> : null}
                    </h3>
                    <p className="mt-1 text-[12px] leading-[18px] text-[#cbd5e1]">{plan.text}</p>
                    <ul className={`mt-6 space-y-2 border-t border-[#475569]/40 pt-6 text-[14px] leading-[22px] ${plan.featured ? "text-[#f8fafc]" : "text-[#cbd5e1]"}`}>
                      {plan.points.map((point) => (
                        <li className="flex items-center gap-2" key={point}>
                          <span className="material-symbols-outlined text-[18px] text-[#3b66f5]">check_circle</span>
                          <span className={plan.featured ? "font-semibold" : ""}>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    className={`mt-10 w-full rounded-full py-2 text-center text-[13px] leading-[18px] font-semibold transition-colors ${
                      plan.featured
                        ? "bg-[#3b66f5] font-bold text-[#ffffff] shadow-lg hover:scale-[1.02] hover:bg-[#254be3]"
                        : "bg-[#334155] text-[#f8fafc] hover:bg-[#64748b]"
                    }`}
                    href={plan.href}
                  >
                    {plan.cta}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="w-full scroll-mt-24 bg-[#e8edf2] py-24 text-[#0f172a]" id="faq">
          <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
            <div className="grid grid-cols-1 gap-16 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-4" data-reveal="scroll">
                <span className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#64748b] uppercase">Questions</span>
                <h2 className="text-[28px] leading-9 font-bold text-[#0f172a] sm:text-[40px] sm:leading-[48px]">Frequently asked questions</h2>
                <p className="text-[14px] leading-[22px] text-[#475569]">
                  A location report explains what the available information says about a place, including what remains uncertain.
                </p>
                <a
                  className="inline-flex items-center gap-1 rounded-full bg-[#0f172a] px-6 py-2 text-[13px] leading-[18px] font-semibold text-white hover:bg-black"
                  href="mailto:hello@sitedecide.com"
                >
                  <span>Contact us</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </a>
              </div>
              <div className="lg:col-span-8">
                <FaqList items={faqs} />
              </div>
            </div>
          </div>
        </section>

        <section className="w-full bg-[#e8edf2] pb-24">
          <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
            <div
              className="relative flex flex-col items-center justify-between gap-10 overflow-hidden rounded-[2rem] bg-[#0f172a] p-8 text-[#f8fafc] shadow-2xl sm:p-16 md:flex-row md:p-24"
              data-reveal="scroll"
            >
              <div className="pointer-events-none absolute top-0 -right-20 size-96 rounded-full bg-[#3b66f5]/20 blur-[90px]" />
              <div className="relative z-10 max-w-xl">
                <span className="mb-1 block text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#3b66f5] uppercase">
                  Start with one address
                </span>
                <h2 className="text-[28px] leading-9 font-bold tracking-tight text-white sm:text-[40px] sm:leading-[48px]">
                  Check a location before you commit.
                </h2>
                <p className="mt-2 text-[16px] leading-[26px] text-[#94a3b8]">
                  Choose an address, see the surrounding area, and read what looks promising, what might be a problem, and what you still need to check.
                </p>
              </div>
              <a
                className="relative z-10 inline-flex shrink-0 items-center gap-2 rounded-full bg-[#3b66f5] px-10 py-4 text-[20px] leading-7 font-semibold text-[#ffffff] shadow-[0_10px_30px_rgba(59,102,245,0.35)] transition-transform hover:scale-[1.03] hover:bg-[#254be3]"
                href="#analyze"
              >
                <span>Analyze a location</span>
                <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
              </a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
      </LandingMotion>
    </div>
  );
}
