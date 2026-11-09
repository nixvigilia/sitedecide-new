"use client";

import { useState } from "react";

type FaqItem = {
  question: string;
  answer: string;
};

export function FaqList({ items }: { items: readonly FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="space-y-2">
      {items.map((item, index) => {
        const isOpen = open === index;
        return (
          <div className="rounded-2xl bg-white p-4 shadow-sm" data-reveal="scroll" key={item.question}>
            <button
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 text-left text-[18px] leading-7 font-semibold text-[#0f172a] sm:text-[20px]"
              onClick={() => setOpen(isOpen ? null : index)}
              type="button"
            >
              <span>{item.question}</span>
              <span className={`material-symbols-outlined shrink-0 text-[20px] transition-transform ${isOpen ? "rotate-180" : ""}`}>
                expand_more
              </span>
            </button>
            {isOpen ? (
              <p className="mt-3 border-t border-[#e2e8f0] pt-3 text-[14px] leading-[22px] text-[#475569]">{item.answer}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
