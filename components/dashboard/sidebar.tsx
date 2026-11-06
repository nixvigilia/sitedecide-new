import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { signOut } from "@/app/actions/auth";
import { ChatHistory } from "@/components/dashboard/chat-history";
import { NavLinks, NavLinksFallback } from "@/components/dashboard/nav-links";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { isAdministrator } from "@/lib/auth/is-admin";
import { findChatsByUserId } from "@/lib/data/chat";
import { findProfileIsAdmin } from "@/lib/data/user";

function Logo() {
  return (
    <Link className="flex items-center gap-2.5" href="/dashboard">
      <Image
        alt="SiteDecide Logo"
        className="h-7 w-auto object-contain"
        height={28}
        src="/sitedecide-logo.png"
        width={28}
      />
      <span className="text-base font-bold tracking-tight text-primary">SiteDecide</span>
    </Link>
  );
}

export function DashboardSidebar() {
  return (
    <aside className="hidden w-72 shrink-0 flex-col border-r border-primary/6 bg-surface md:flex">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>

      <div className="flex flex-col gap-4 px-3">
        <Button asChild className="w-full justify-start">
          <Link href="/dashboard/chat">
            <span className="material-symbols-outlined text-[18px]">add</span>
            New analysis chat
          </Link>
        </Button>
        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
      </div>

      <div className="mt-6 flex min-h-0 flex-1 flex-col px-3">
        <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-widest text-outline">
          Recent chats
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Suspense fallback={<HistorySkeleton />}>
            <SidebarChatHistory />
          </Suspense>
        </div>
      </div>

      <div className="border-t border-primary/6 p-3">
        <Suspense fallback={<Skeleton className="h-11 w-full" />}>
          <UserMenu />
        </Suspense>
      </div>
    </aside>
  );
}

export function MobileHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-primary/6 bg-white px-4 md:hidden">
      <Logo />
      <Suspense fallback={<NavLinksFallback compact />}>
        <NavLinks compact />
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
  return <ChatHistory initialChats={chats} />;
}

async function UserMenu() {
  const user = await requireUser();
  const label = user.name ?? user.email ?? "Account";
  return (
    <div className="flex flex-col gap-2">
      <AdminShortcut />
      <div className="flex items-center gap-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-fixed text-sm font-bold text-on-primary-fixed">
        {label.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-primary">{label}</p>
        {user.name && user.email ? (
          <p className="truncate text-xs text-outline">{user.email}</p>
        ) : null}
      </div>
      <form action={signOut}>
        <Button aria-label="Sign out" size="icon" type="submit" variant="ghost">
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
          ? "flex size-9 items-center justify-center rounded-lg text-slate hover:bg-surface-container-low hover:text-primary"
          : "flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate hover:bg-surface-container-low hover:text-primary"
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
        <Skeleton className="h-8 w-full" key={index} />
      ))}
    </div>
  );
}
