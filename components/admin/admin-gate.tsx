import type { ReactNode } from "react";
import { Suspense } from "react";

import { AdminPageFallback, AdminShellFrame } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/lib/auth";

export async function AdminShell({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <AdminShellFrame>
      <Suspense fallback={<AdminPageFallback />}>{children}</Suspense>
    </AdminShellFrame>
  );
}
