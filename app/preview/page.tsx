import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PreviewAnalysis } from "@/components/landing/preview-analysis";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { Skeleton } from "@/components/ui/skeleton";
import { computeSiteAssessment } from "@/lib/assessment/engine";
import type { SiteAssessment } from "@/lib/assessment/schema";
import { getAnalysisTemplate } from "@/lib/assessment/templates";
import { findBusinessCategory, resolveBusinessCategoryId } from "@/lib/map/categories";
import { normalizeCountryCode } from "@/lib/map/countries";
import { geocodeAddress, geocodePlace } from "@/lib/mapbox/search";
import { cleanPreviewAddress } from "@/lib/preview-address";

export const metadata: Metadata = {
  title: "Choose a business - SiteDecide",
  robots: "noindex",
};

type PreviewSearchParams = Promise<{
  address?: string;
  category?: string;
  country?: string;
  lat?: string;
  lng?: string;
}>;

export default function PreviewPage({ searchParams }: { searchParams: PreviewSearchParams }) {
  return (
    <div className="min-h-screen bg-[#0f172a] font-[family-name:var(--font-lexend)] text-[#f8fafc]">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1100px] px-5 pt-28 pb-20 sm:px-8">
        <p className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#3b66f5] uppercase">
          Location
        </p>
        <Suspense fallback={<PreviewSkeleton />}>
          <PreviewContent searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function PreviewContent({ searchParams }: { searchParams: PreviewSearchParams }) {
  const params = await searchParams;
  const address = cleanPreviewAddress(params.address);
  const category = resolveBusinessCategoryId(params.category);
  const country = normalizeCountryCode(params.country);
  const latitude = Number(params.lat);
  const longitude = Number(params.lng);
  const pinned =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;
  let places: Awaited<ReturnType<typeof geocodePlace>> = pinned
    ? [{ name: address, fullAddress: address, latitude, longitude, featureType: null }]
    : [];
  let failed = false;

  if (address && !pinned) {
    try {
      places = await geocodePlace(address, { limit: 5, country: country ?? undefined });
      if (places.length === 0) places = await geocodeAddress(address, { limit: 5, country: country ?? undefined });
    } catch {
      failed = true;
    }
  }

  const place = places[0];
  const label = place ? (place.fullAddress ?? place.name) : null;

  let analysis: Awaited<ReturnType<typeof computeSiteAssessment>> | null = null;
  if (place && category) {
    try {
      analysis = await computeSiteAssessment({
        site: { label: label ?? address ?? "", latitude: place.latitude, longitude: place.longitude },
        businessCategoryId: category,
        travelProfiles: ["walking", "driving"],
      });
    } catch {
      analysis = null;
    }
  }

  const categoryLabel = findBusinessCategory(category)?.label ?? getAnalysisTemplate(category).label;
  const reading = analysis ? readPreview(analysis, categoryLabel) : null;
  const nextParams = new URLSearchParams({
    address: label ?? "",
    category: category ?? "",
  });
  if (country) nextParams.set("country", country);
  const next = `/dashboard/chat?${nextParams.toString()}`;
  const signupHref = `/signup?next=${encodeURIComponent(next)}&address=${encodeURIComponent(label ?? "")}&category=${encodeURIComponent(categoryLabel)}`;

  return (
    <>
      <p className="mt-3 text-[13px] leading-[18px] text-[#94a3b8]">
        Free preview{categoryLabel ? ` · ${categoryLabel}` : ""}
      </p>
      <h1 className="mt-2 text-[32px] leading-[40px] font-bold tracking-[-0.02em] sm:text-[40px] sm:leading-[48px]">
        {label || address || "Enter an address"}
      </h1>
      {place && category && reading ? (
        <PreviewAnalysis
          categoryLabel={categoryLabel}
          competitors={reading.competitors}
          moreCompetitors={reading.moreCompetitors}
          place={place}
          sections={reading.sections}
          signupHref={signupHref}
          summary={reading.summary}
        />
      ) : (
        <div className="mt-8 max-w-xl rounded-[2rem] bg-[#1e293b] p-8">
          <p className="text-[16px] leading-[26px] text-[#cbd5e1]">
            {failed
              ? "Place search is unavailable right now. Try the address again in a moment."
              : place && !category
                ? "Choose a business type on the home page to see the analysis."
                : "We could not place that address. Try a street and a city."}
          </p>
          <Link className="mt-4 inline-flex font-semibold text-[#3b66f5]" href="/#analyze">
            {place && !category ? "Choose a business" : "Try another address"}
          </Link>
        </div>
      )}
    </>
  );
}

const PREVIEW_COMPETITORS = 3;

function readPreview(analysis: SiteAssessment, categoryLabel: string) {
  const competitors = analysis.direct?.nearest ?? [];
  const nearest = competitors[0];
  const withinOneKm = competitors.filter((item) => item.distanceMeters <= 1000);
  const walk = (analysis.travel ?? []).find((area) => area.profile === "walking");
  const retrieved = analysis.direct?.retrieved ?? false;
  const capped = Boolean(analysis.direct?.capped);
  const kind = categoryLabel.toLowerCase();
  const shown = competitors.slice(0, PREVIEW_COMPETITORS);

  if (!retrieved) {
    return {
      summary: `The search for nearby ${kind} businesses did not return results, so this preview cannot describe who is already listed around this address.`,
      sections: [],
      competitors: [],
      moreCompetitors: false,
    };
  }

  const summary = !nearest
    ? `This search did not return another ${kind} near the address.`
    : competitors.length === 1
      ? `${nearest.name} is the only listed ${kind} in this search, about ${formatKm(nearest.distanceMeters)} away.`
      : withinOneKm.length >= 2
        ? `${nearest.name} is the closest listed ${kind}, about ${formatKm(nearest.distanceMeters)} away. ${withinOneKm.length} of the closest matches sit within 1 km, so this category is gathered around the address rather than scattered across the wider area.`
        : nearest.distanceMeters > 3000
          ? `The closest listed ${kind} in this search is ${nearest.name}, about ${formatKm(nearest.distanceMeters)} away. The matches are not gathered around this address.`
          : `${nearest.name} is the closest listed ${kind}, about ${formatKm(nearest.distanceMeters)} away. The other matches in this search sit farther out, so the category shows up nearby without forming a tight group at this address.`;

  const competition = !nearest
    ? `A new ${kind} would not be next to another listed ${kind} in these results.`
    : competitors.length === 1
      ? `${nearest.name} is the only ${kind} this search names near the address.`
      : withinOneKm.length >= 2
        ? `Opening a ${kind} here means joining a stretch where similar businesses are already listed close together, starting with ${nearest.name}. People looking for a ${kind} nearby already have named options within a short trip.`
        : nearest.distanceMeters > 3000
          ? `The ${kind} businesses in this search sit far enough from the address that they may serve a different set of customers. ${nearest.name} is the nearest of them.`
          : `A new ${kind} would have ${nearest.name} as the nearest listed match, with the rest of this search spread beyond that. The category is present in the wider area, and these results do not show a row of similar businesses on the same block.`;

  const sections = [{ title: "Competition", text: competition }];
  if (walk) {
    sections.push({
      title: "Accessibility",
      text: `A ${walk.minutes}-minute walk from this address covers about ${walk.areaKm2} km². That is the area customers on foot could come from, in ordinary walking conditions.`,
    });
  }

  return {
    summary,
    sections,
    competitors: shown.map((item) => ({
      name: item.name,
      distanceMeters: item.distanceMeters,
      latitude: item.latitude,
      longitude: item.longitude,
    })),
    moreCompetitors: competitors.length > PREVIEW_COMPETITORS || capped,
  };
}

function formatKm(meters: number) {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function PreviewSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="mt-3">
      <p className="text-[13px] leading-[18px] text-[#94a3b8]">Preparing your free preview</p>
      <Skeleton className="mt-3 h-10 w-full max-w-xl bg-[#1e293b]" />
      <Skeleton className="mt-8 h-72 w-full rounded-[2rem] bg-[#1e293b]" />
      <Skeleton className="mt-6 h-40 w-full rounded-[2rem] bg-[#1e293b]" />
      <Skeleton className="mt-6 h-48 w-full rounded-[2rem] bg-[#1e293b]" />
    </div>
  );
}
