import Link from "next/link";
import { Suspense } from "react";

import { signOut } from "@/app/actions/auth";
import { ChatHistory } from "@/components/dashboard/chat-history";
import { NavLinks, NavLinksFallback } from "@/components/dashboard/nav-links";
import { Wordmark } from "@/components/landing/wordmark";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { isAdministrator } from "@/lib/auth/is-admin";
import { findChatsByUserId } from "@/lib/data/chat";
import { findProfileIsAdmin } from "@/lib/data/user";

export function DashboardSidebar() {
  return (
    <aside className="hidden w-72 shrink-0 flex-col overflow-hidden rounded-[1.75rem] bg-[#0f172a] text-[#f8fafc] shadow-[0_10px_35px_rgba(15,23,42,0.18)] md:flex">
      <div className="flex h-20 items-center px-5">
        <Wordmark href="/dashboard" mark={32} />
      </div>

      <div className="flex flex-col gap-4 px-3">
        <Link
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#3b66f5] px-4 text-[13px] leading-[18px] font-semibold text-white shadow-[0_8px_24px_rgba(59,102,245,0.35)] transition-colors hover:bg-[#254be3]"
          href="/dashboard/chat"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          New analysis
        </Link>
        <Suspense fallback={<NavLinksFallback tone="dark" />}>
          <NavLinks tone="dark" />
        </Suspense>
      </div>

      <div className="mt-6 flex min-h-0 flex-1 flex-col px-3">
        <p className="px-3 pb-2 text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#94a3b8] uppercase">
          Recent chats
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Suspense fallback={<HistorySkeleton />}>
            <SidebarChatHistory />
          </Suspense>
        </div>
      </div>

      <div className="border-t border-white/10 p-3">
        <Suspense fallback={<Skeleton className="h-11 w-full bg-[#1e293b]" />}>
          <UserMenu />
        </Suspense>
      </div>
    </aside>
  );
}

export function MobileHeader() {
  return (
    <header className="mb-2.5 flex h-16 shrink-0 items-center justify-between rounded-[1.75rem] bg-[#0f172a] px-4 text-[#f8fafc] shadow-[0_10px_35px_rgba(15,23,42,0.18)] md:hidden">
      <Wordmark href="/dashboard" mark={28} />
      <Suspense fallback={<NavLinksFallback compact tone="dark" />}>
        <NavLinks compact tone="dark" />
      </Suspense>
      <Suspense fallback={null}>
        <AdminShortcut compact />
      </Suspense>
    </header>
  );
}

async function SidebarChatHistory() {
  const user = await requireUser();
  const chats = await findChatsByUserId(user.id, 30);
  return <ChatHistory initialChats={chats} tone="dark" />;
}

async function UserMenu() {
  const user = await requireUser();
  const label = user.name ?? user.email ?? "Account";
  return (
    <div className="flex flex-col gap-2">
      <AdminShortcut />
      <div className="flex items-center gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3b66f5] text-sm font-bold text-white">
          {label.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#f8fafc]">{label}</p>
          {user.name && user.email ? (
            <p className="truncate text-xs text-[#94a3b8]">{user.email}</p>
          ) : null}
        </div>
        <form action={signOut}>
          <Button
            aria-label="Sign out"
            className="rounded-full text-[#cbd5e1] hover:bg-[#1e293b] hover:text-white"
            size="icon"
            type="submit"
            variant="ghost"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </Button>
        </form>
      </div>
    </div>
  );
}

async function AdminShortcut({ compact = false }: { compact?: boolean }) {
  const user = await requireUser();
  if (!isAdministrator(await findProfileIsAdmin(user.id))) return null;
  return (
    <Link
      className={
        compact
          ? "flex size-9 items-center justify-center rounded-full text-[#cbd5e1] hover:bg-[#1e293b] hover:text-white"
          : "flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold text-[#cbd5e1] hover:bg-[#1e293b] hover:text-white"
      }
      href="/admin/monitoring"
    >
      <span className="material-symbols-outlined text-[18px]">monitoring</span>
      {compact ? <span className="sr-only">Monitoring</span> : "Monitoring"}
    </Link>
  );
}

function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-2 px-1">
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton className="h-8 w-full bg-[#1e293b]" key={index} />
      ))}
    </div>
  );
}
