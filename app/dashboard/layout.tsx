import type { Metadata } from "next";
import type { ReactNode } from "react";

import { DashboardSidebar, MobileHeader } from "@/components/dashboard/sidebar";

export const metadata: Metadata = {
  title: "Dashboard - SiteDecide",
  robots: "noindex",
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh gap-2.5 overflow-hidden bg-[#e8edf2] p-2.5 font-[family-name:var(--font-lexend)] text-[#0f172a] selection:bg-[#3b66f5] selection:text-white print:block print:h-auto print:overflow-visible print:bg-white print:p-0 print:font-sans">
      <div className="contents print:hidden">
        <DashboardSidebar />
      </div>
      <div className="flex min-w-0 flex-1 flex-col print:block">
        <div className="contents print:hidden">
          <MobileHeader />
        </div>
        <main className="min-h-0 flex-1 print:block">{children}</main>
      </div>
    </div>
  );
}
