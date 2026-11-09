"use client";

import Link from "next/link";

import { PreviewPinMap } from "@/components/landing/preview-pin-map";

export type PreviewPlace = {
  name: string;
  fullAddress: string | null;
  latitude: number;
  longitude: number;
};

export type PreviewCompetitor = {
  name: string;
  distanceMeters: number;
  latitude: number;
  longitude: number;
};

const SHOWN_COMPETITORS = 3;

const ACCOUNT_BENEFITS = [
  "See more nearby businesses and a fuller reading of the competition.",
  "Look up published population figures for this place, with the source and the area they cover.",
  "Ask follow-up questions about this location. Chat stays rate-limited.",
  "Save the analysis and compare it with other places for the same business.",
] as const;

export type PreviewSection = {
  title: string;
  text: string;
};

export function PreviewAnalysis({
  place,
  categoryLabel,
  summary,
  competitors,
  moreCompetitors,
  sections,
  signupHref,
}: {
  place: PreviewPlace;
  categoryLabel: string;
  summary: string;
  competitors: PreviewCompetitor[];
  moreCompetitors: boolean;
  sections: PreviewSection[];
  signupHref: string;
}) {
  const label = place.fullAddress ?? place.name;
  const shown = (competitors ?? []).slice(0, SHOWN_COMPETITORS);
  const reading = sections ?? [];

  return (
    <div className="mt-8 flex flex-col gap-6">
      <div className="overflow-hidden rounded-[2rem] bg-[#e8edf2]">
        <PreviewPinMap
          key={`${place.latitude}-${place.longitude}`}
          label={label}
          latitude={place.latitude}
          longitude={place.longitude}
          nearby={shown}
        />
      </div>

      <section className="rounded-[2rem] bg-[#1e293b] p-6 sm:p-8">
        <p className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#3b66f5] uppercase">Free preview</p>
        <h2 className="mt-2 text-[22px] leading-7 font-bold tracking-[-0.02em]">What this location tells us</h2>
        <p className="mt-3 max-w-3xl text-[16px] leading-[26px] text-[#cbd5e1]">{summary}</p>
      </section>

      {shown.length > 0 ? (
        <section className="rounded-[2rem] bg-[#1e293b] p-6 sm:p-8">
          <h2 className="text-[18px] leading-6 font-bold">Nearby {categoryLabel.toLowerCase()} businesses</h2>
          <table className="mt-4 w-full text-left text-[14px] leading-[22px]">
            <thead>
              <tr className="text-[11px] tracking-[0.12em] text-[#94a3b8] uppercase">
                <th className="pb-2 font-bold">Business</th>
                <th className="pb-2 text-right font-bold">Distance</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((item, index) => (
                <tr className="border-t border-[#334155]" key={`${item.name}-${index}`}>
                  <td className="py-2 pr-4 text-[#f8fafc]">{item.name}</td>
                  <td className="py-2 text-right text-[#cbd5e1]">{formatDistance(item.distanceMeters)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {moreCompetitors ? (
            <p className="mt-3 text-[13px] leading-[18px] text-[#94a3b8]">
              These are the closest matches returned, not every business in the area.
            </p>
          ) : null}
        </section>
      ) : null}

      {reading.length > 0 ? (
        <section className="flex flex-col gap-4">
          {reading.map((section) => (
            <article className="rounded-[2rem] bg-[#1e293b] p-6 sm:p-8" key={section.title}>
              <h2 className="text-[18px] leading-6 font-bold">{section.title}</h2>
              <p className="mt-2 max-w-3xl text-[15px] leading-[24px] text-[#cbd5e1]">{section.text}</p>
            </article>
          ))}
        </section>
      ) : null}

      <section className="rounded-[2rem] bg-[#020617] p-6 sm:p-8">
        <h2 className="text-[22px] leading-7 font-bold tracking-[-0.02em]">There is more to understand about this location.</h2>
        <p className="mt-3 max-w-2xl text-[15px] leading-[24px] text-[#cbd5e1]">
          This preview is a first look. A free account continues from the same address and business.
        </p>
        <ul className="mt-4 flex max-w-2xl flex-col gap-2 text-[15px] leading-[24px] text-[#cbd5e1]">
          {ACCOUNT_BENEFITS.map((benefit) => (
            <li className="flex gap-2" key={benefit}>
              <span className="text-[#3b66f5]">·</span>
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
        <Link
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-[#3b66f5] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#254be3]"
          href={signupHref}
        >
          Create a free account
          <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
        </Link>
      </section>
    </div>
  );
}

function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}
