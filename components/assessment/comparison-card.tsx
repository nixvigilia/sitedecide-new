import Link from "next/link";

import type { PlaceComparison } from "@/lib/assessment/compare";

export function ComparisonCard({
  comparison,
}: {
  comparison: Extract<PlaceComparison, { ok: true }>;
}) {
  return (
    <article className="rounded-xl border border-primary/8 bg-white p-4 text-left shadow-level-1">
      <p className="text-xs font-semibold tracking-wide text-outline uppercase">Place comparison</p>
      <h2 className="mt-1 text-base font-semibold text-primary">{comparison.title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate">{comparison.headline}</p>
      <ul className="mt-3 flex flex-col gap-2.5">
        {comparison.differences.map((difference) => (
          <li key={difference.topic}>
            <p className="text-xs font-semibold text-primary">{difference.topic}</p>
            <p className="text-sm leading-relaxed text-slate">{difference.text}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm leading-relaxed text-primary">{comparison.nextStep}</p>
      <ul className="mt-3 flex flex-col gap-1.5">
        {comparison.places.map((place) => (
          <li key={place.id}>
            <Link className="text-sm font-semibold text-primary hover:text-sky" href={`/dashboard/analyses/${place.id}`}>
              {place.name}
            </Link>
            <span className="text-sm text-slate"> · {place.statusLabel}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}
