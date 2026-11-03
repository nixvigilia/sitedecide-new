import type { Metadata } from "next";
import type { ReactNode } from "react";

import { DashboardSidebar, MobileHeader } from "@/components/dashboard/sidebar";

export const metadata: Metadata = {
  title: "Dashboard - SiteDecide",
  robots: "noindex",
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh overflow-hidden bg-surface">
      <DashboardSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <main className="min-h-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
