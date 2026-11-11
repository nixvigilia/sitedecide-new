import Link from "next/link";
import { Suspense } from "react";

import { AnalysisCard } from "@/components/dashboard/analysis-card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { findAnalysesByUserId } from "@/lib/data/analysis";
import { findChatsByUserId } from "@/lib/data/chat";
import { formatDate } from "@/lib/format";

export default function DashboardPage() {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
        <section className="relative overflow-hidden rounded-[2rem] bg-[#0f172a] p-8 text-[#f8fafc] shadow-2xl sm:p-10">
          <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-[#3b66f5]/25 blur-[80px]" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex max-w-xl flex-col gap-3">
              <p className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#3b66f5] uppercase">
                Location brief
              </p>
              <Suspense fallback={<Skeleton className="h-10 w-64 bg-[#1e293b]" />}>
                <Greeting />
              </Suspense>
              <p className="text-[15px] leading-[24px] text-[#cbd5e1]">
                Lock an address, see who is nearby, and read a brief before you commit.
              </p>
            </div>
            <Link
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#3b66f5] px-6 py-3 text-[14px] leading-[22px] font-semibold text-white shadow-[0_10px_30px_rgba(59,102,245,0.35)] transition-colors hover:bg-[#254be3]"
              href="/dashboard/chat"
            >
              Start an analysis
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
          </div>
        </section>

        <SupportSiteDecide />

        <section className="flex flex-col gap-3">
          <SectionHeader href="/dashboard/analyses" title="Recent analyses" />
          <Suspense fallback={<CardGridSkeleton />}>
            <RecentAnalyses />
          </Suspense>
        </section>

        <section className="flex flex-col gap-3">
          <SectionHeader href="/dashboard/chat" linkLabel="New chat" title="Recent conversations" />
          <Suspense fallback={<Skeleton className="h-40 w-full" />}>
            <RecentChats />
          </Suspense>
        </section>
      </div>
    </div>
  );
}

async function Greeting() {
  const user = await requireUser();
  const firstName = user.name?.split(" ")[0];
  return (
    <h1 className="text-[28px] leading-9 font-bold tracking-tight text-white sm:text-[36px] sm:leading-[44px]">
      {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
    </h1>
  );
}

async function RecentAnalyses() {
  const user = await requireUser();
  const analyses = await findAnalysesByUserId(user.id, 6);
  if (analyses.length === 0) {
    return (
      <EmptyCard
        icon="bookmarks"
        text='No saved analyses yet. Ask the assistant to "save this analysis" once you like a location.'
      />
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {analyses.map((analysis) => (
        <AnalysisCard analysis={analysis} key={analysis.id} />
      ))}
    </div>
  );
}

async function RecentChats() {
  const user = await requireUser();
  const chats = await findChatsByUserId(user.id, 8);
  if (chats.length === 0) {
    return <EmptyCard icon="forum" text="No conversations yet." />;
  }
  return (
    <ul className="overflow-hidden rounded-[2rem] bg-white shadow-[0_10px_35px_rgba(0,0,0,0.04)]">
      {chats.map((chat) => (
        <li className="border-b border-[#e2e8f0] last:border-b-0" key={chat.id}>
          <Link
            className="flex items-center justify-between gap-4 px-5 py-4 text-[14px] leading-[22px] hover:bg-[#f8fafc]"
            href={`/dashboard/chat/${chat.id}`}
          >
            <span className="truncate font-semibold text-[#0f172a]">{chat.title}</span>
            <span className="shrink-0 text-[12px] leading-[18px] text-[#64748b]">{formatDate(chat.updatedAt)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function SectionHeader({
  title,
  href,
  linkLabel = "View all",
}: {
  title: string;
  href: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#64748b] uppercase">{title}</h2>
      <Link className="inline-flex items-center gap-1 text-[13px] leading-[18px] font-semibold text-[#3b66f5] hover:underline" href={href}>
        {linkLabel}
        <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
      </Link>
    </div>
  );
}

function EmptyCard({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[2rem] bg-white p-6 text-[14px] leading-[22px] text-[#475569] shadow-[0_10px_35px_rgba(0,0,0,0.04)]">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#e8eeff] text-[#3b66f5]">
        <span className="material-symbols-outlined text-[22px]">{icon}</span>
      </span>
      {text}
    </div>
  );
}

const BUY_ME_A_COFFEE_URL = "https://buymeacoffee.com/nixvigilia";

function SupportSiteDecide() {
  return (
    <section className="flex flex-col gap-5 rounded-[2rem] bg-white p-8 shadow-[0_10px_35px_rgba(0,0,0,0.04)] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex max-w-xl flex-col gap-2">
        <p className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#64748b] uppercase">Optional</p>
        <h2 className="text-[20px] leading-7 font-bold tracking-tight text-[#0f172a]">Support SiteDecide</h2>
        <p className="text-[14px] leading-[22px] text-[#475569]">
          If a brief helped you compare a site, you can support the work that keeps the maps and research running.
        </p>
      </div>
      <a
        className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#0f172a] px-6 py-3 text-[13px] leading-[18px] font-semibold text-white hover:bg-black"
        href={BUY_ME_A_COFFEE_URL}
        rel="noopener noreferrer"
        target="_blank"
      >
        Buy me a coffee
      </a>
    </section>
  );
}

function CardGridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton className="h-28" key={index} />
      ))}
    </div>
  );
}
