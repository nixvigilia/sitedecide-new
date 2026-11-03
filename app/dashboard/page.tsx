import Link from "next/link";
import { Suspense } from "react";

import { AnalysisCard } from "@/components/dashboard/analysis-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { findAnalysesByUserId } from "@/lib/data/analysis";
import { findChatsByUserId } from "@/lib/data/chat";
import { formatDate } from "@/lib/format";

export default function DashboardPage() {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 rounded-xl border border-primary/8 bg-gradient-to-br from-surface-container-low via-white to-white p-6 shadow-level-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <Suspense fallback={<Skeleton className="h-7 w-48" />}>
              <Greeting />
            </Suspense>
            <p className="text-sm text-slate">
              Ask the assistant about a neighborhood, scan competitors, and save
              what you learn.
            </p>
          </div>
          <Button asChild>
            <Link href="/dashboard/chat">
              <span className="material-symbols-outlined text-[18px]">add</span>
              Start an analysis
            </Link>
          </Button>
        </div>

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
    <h1 className="text-xl font-bold tracking-tight text-primary">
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
    <ul className="divide-y divide-primary/6 overflow-hidden rounded-xl border border-primary/8 bg-white shadow-level-1">
      {chats.map((chat) => (
        <li key={chat.id}>
          <Link
            className="flex items-center justify-between gap-4 px-4 py-3 text-sm hover:bg-surface-container-low"
            href={`/dashboard/chat/${chat.id}`}
          >
            <span className="truncate font-medium text-primary">{chat.title}</span>
            <span className="shrink-0 text-xs text-outline">{formatDate(chat.updatedAt)}</span>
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
      <h2 className="text-sm font-bold uppercase tracking-widest text-outline">{title}</h2>
      <Link className="text-xs font-semibold text-primary hover:text-sky" href={href}>
        {linkLabel}
      </Link>
    </div>
  );
}

function EmptyCard({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-dashed border-primary/15 bg-white p-5 text-sm text-slate">
      <span className="material-symbols-outlined text-[20px] text-sky">{icon}</span>
      {text}
    </div>
  );
}

const BUY_ME_A_COFFEE_URL = "https://buymeacoffee.com/nixvigilia";

function SupportSiteDecide() {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-primary/8 bg-white p-6 shadow-level-1 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-bold tracking-tight text-primary">
          Support SiteDecide ☕
        </h2>
        <p className="max-w-xl text-sm text-slate">
          Help us make location intelligence more accessible. If SiteDecide has
          helped you explore business locations, understand neighborhoods, or
          make a better decision, consider supporting its development.
        </p>
        <p className="text-xs text-outline">
          Every contribution helps us improve SiteDecide. Completely optional.
        </p>
      </div>
      <Button asChild className="shrink-0" variant="outline">
        <a href={BUY_ME_A_COFFEE_URL} rel="noopener noreferrer" target="_blank">
          Buy us a coffee
        </a>
      </Button>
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
