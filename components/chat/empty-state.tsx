import type { ReactNode } from "react";

import { guidedPrompts } from "@/lib/assessment/templates";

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
  const prompts = guidedPrompts(businessCategory);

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
        <div className="flex w-full flex-col gap-2">
          <p className="text-left text-xs font-semibold tracking-widest text-outline uppercase">
            What would you like to investigate?
          </p>
          <div className="grid w-full gap-2 sm:grid-cols-2">
            {prompts.map((prompt) => (
              <button
                className="flex items-start gap-2.5 rounded-xl border border-primary/8 bg-white p-3 text-left shadow-level-1 transition-colors hover:border-sky/40 hover:bg-surface-container-low"
                key={prompt.id}
                onClick={() => onPick(prompt.prompt)}
                type="button"
              >
                <span className="material-symbols-outlined mt-px text-[18px] text-sky">{prompt.icon}</span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-semibold text-primary">{prompt.label}</span>
                  <span className="text-xs text-slate">{prompt.detail}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
