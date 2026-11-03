import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";

import { AdminLayoutFallback } from "@/components/admin/admin-shell";
import { AdminShell } from "@/components/admin/admin-gate";

export const metadata: Metadata = {
  title: "Monitoring - SiteDecide",
  robots: "noindex",
};

/** Admin routes use auth and database reads on every request; not instant navigations. */
export const instant = false;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminLayoutFallback />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
