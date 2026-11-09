import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { AdminNav } from "@/components/admin/nav";
import { Skeleton } from "@/components/ui/skeleton";

export function AdminLayoutFallback() {
  return (
    <div className="flex h-dvh overflow-hidden bg-surface">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-primary/6 bg-white md:flex">
        <div className="flex h-16 items-center px-5">
          <Skeleton className="h-7 w-32" />
        </div>
        <div className="flex flex-col gap-2 px-3">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton className="h-9 w-full" key={index} />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center border-b border-primary/6 bg-white px-4 md:hidden">
          <Skeleton className="h-5 w-24" />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto p-8">
          <Skeleton className="mb-4 h-8 w-48" />
          <Skeleton className="h-64 w-full" />
        </main>
      </div>
    </div>
  );
}

export function AdminPageFallback() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function AdminShellFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh overflow-hidden bg-surface">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-primary/6 bg-white md:flex">
        <div className="flex h-16 items-center px-5">
          <Link className="flex items-center gap-2.5" href="/dashboard">
            <Image
              alt="SiteDecide Logo"
              className="h-7 w-auto object-contain"
              height={28}
              src="/sitedecide-logo.png"
              width={28}
            />
            <span className="text-base font-bold tracking-tight text-primary">Monitoring</span>
          </Link>
        </div>
        <div className="px-3">
          <AdminNav />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-primary/6 bg-white px-4 md:hidden">
          <Link className="text-sm font-bold text-primary" href="/dashboard">
            SiteDecide
          </Link>
          <AdminNav compact />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
