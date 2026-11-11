import type { Metadata } from "next";
import type { ReactNode } from "react";

import { DashboardFrame } from "@/components/dashboard/dashboard-frame";
import { DashboardSidebar, MobileHeader } from "@/components/dashboard/sidebar";

export const metadata: Metadata = {
  title: "Dashboard - SiteDecide",
  robots: "noindex",
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardFrame sidebar={<DashboardSidebar />}>
      <div className="contents print:hidden">
        <MobileHeader />
      </div>
      <main className="min-h-0 flex-1 print:block">{children}</main>
    </DashboardFrame>
  );
}
