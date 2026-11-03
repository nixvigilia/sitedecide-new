import type { ReactNode } from "react";

import { findBusinessCategory } from "@/lib/map/categories";

export function EmptyState({
  ready,
  detail,
  businessCategory,
  onPick,
  setup,
}: {
  ready: boolean;
  detail: string;
  businessCategory: string | null;
  onPick: (text: string) => void;
  setup?: ReactNode;
}) {
  const business = findBusinessCategory(businessCategory);
  const kind = business?.label.toLowerCase() ?? "this business";
  const suggestions = [
    "Who can reach this site in an 8 minute drive?",
    `What nearby ${kind} competitors should I know about?`,
    `Does this site fit a ${kind}?`,
    "What have I already analysed near this site?",
  ];

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 px-4 py-8 text-center sm:py-12">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-secondary-fixed text-on-secondary-container shadow-level-1">
        <span className="material-symbols-outlined text-[24px]">travel_explore</span>
      </div>
      <div className="flex max-w-md flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-primary">
          What are you thinking of opening?
        </h1>
        <p className="text-sm leading-relaxed text-slate">{detail}</p>
      </div>
      {setup ? (
        <div className="w-full rounded-2xl border border-primary/10 bg-white p-3 text-left shadow-level-2 sm:p-4">
          {setup}
        </div>
      ) : null}
      {ready ? (
        <div className="grid w-full gap-2 sm:grid-cols-2">
          {suggestions.map((suggestion) => (
            <button
              className="rounded-xl border border-primary/8 bg-white p-3 text-left text-sm text-primary shadow-level-1 transition-colors hover:border-sky/40 hover:bg-surface-container-low"
              key={suggestion}
              onClick={() => onPick(suggestion)}
              type="button"
            >
              {suggestion}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
