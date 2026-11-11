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
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-5 px-4 py-6 text-center sm:gap-6 sm:py-14">
      <div className="inline-flex items-center gap-2 rounded-full bg-[#e8eeff] px-4 py-1 text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#1d3bbd]">
        <span className="size-2 rounded-full bg-[#3b66f5]" />
        Lock a site first
      </div>
      <div className="flex max-w-lg flex-col gap-2">
        <h1 className="text-[22px] leading-7 font-bold tracking-tight text-[#0f172a] sm:text-[36px] sm:leading-[44px]">
          What are you thinking of opening?
        </h1>
        <p className="text-[15px] leading-[24px] text-[#475569]">{detail}</p>
      </div>
      {setup ? (
        <div className="w-full rounded-[2rem] bg-[#f8fafc] p-4 text-left sm:p-6">{setup}</div>
      ) : null}
      {ready ? (
        <div className="flex w-full flex-col gap-3">
          <p className="text-left text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#64748b] uppercase">
            What would you like to investigate?
          </p>
          <div className="grid w-full gap-3 sm:grid-cols-2">
            {prompts.map((prompt) => (
              <button
                className="flex items-start gap-3 rounded-[1.5rem] bg-[#f8fafc] p-4 text-left transition-colors hover:bg-[#e8eeff]"
                key={prompt.id}
                onClick={() => onPick(prompt.prompt)}
                type="button"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#e8eeff] text-[#3b66f5]">
                  <span className="material-symbols-outlined text-[20px]">{prompt.icon}</span>
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[14px] leading-[22px] font-bold text-[#0f172a]">{prompt.label}</span>
                  <span className="text-[12px] leading-[18px] text-[#475569]">{prompt.detail}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
