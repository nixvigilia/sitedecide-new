"use client";

import { useState, type ReactNode } from "react";

export function DashboardFrame({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="flex h-dvh gap-2 overflow-hidden bg-[#e8edf2] p-2 font-[family-name:var(--font-lexend)] text-[#0f172a] selection:bg-[#3b66f5] selection:text-white md:gap-2.5 md:p-2.5 print:block print:h-auto print:overflow-visible print:bg-white print:p-0 print:font-sans">
      <div className={sidebarOpen ? "relative hidden shrink-0 md:flex print:hidden" : "hidden"}>
        {sidebar}
        <button
          aria-pressed
          className="absolute top-5 right-3 z-10 flex size-8 items-center justify-center rounded-full bg-white/10 text-[#f8fafc] hover:bg-white/20"
          onClick={() => setSidebarOpen(false)}
          title="Hide chat list"
          type="button"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          <span className="sr-only">Hide chat list</span>
        </button>
      </div>
      <div className="relative flex min-w-0 flex-1 flex-col print:block">
        {!sidebarOpen ? (
          <button
            aria-pressed={false}
            className="absolute top-4 left-3 z-20 hidden size-9 items-center justify-center rounded-full bg-[#0f172a] text-white shadow-level-2 hover:bg-black md:flex print:hidden"
            onClick={() => setSidebarOpen(true)}
            title="Show chat list"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">menu</span>
            <span className="sr-only">Show chat list</span>
          </button>
        ) : null}
        {children}
      </div>
    </div>
  );
}
