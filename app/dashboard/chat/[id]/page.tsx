import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { Chat } from "@/components/chat/chat";
import { Skeleton } from "@/components/ui/skeleton";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import { requireUser } from "@/lib/auth";
import { findChatForUser } from "@/lib/data/chat";
import { findMessagesForChat, findVotesForChat } from "@/lib/data/message";
import { findProfileSearchCountryCode } from "@/lib/data/user";
import { parseChatBusinessCategory, parseChatMapState, parseChatOperatingModel } from "@/lib/map/chat-session";

export default function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <ChatLoader params={params} />
    </Suspense>
  );
}

async function ChatLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const user = await requireUser();
  const chat = await findChatForUser(id, user.id);
  if (!chat) notFound();

  const [messages, votes, initialSearchCountry] = await Promise.all([
    findMessagesForChat(id, user.id),
    findVotesForChat(id, user.id),
    findProfileSearchCountryCode(user.id),
  ]);

  return (
    <Chat
      chatId={id}
      initialBusinessCategory={parseChatBusinessCategory(chat.businessCategoryId)}
      initialOperatingModel={parseChatOperatingModel(chat.operatingModel)}
      initialMapView={parseChatMapState(chat.mapState)}
      initialMessages={messages as SiteDecideUIMessage[]}
      initialSearchCountry={initialSearchCountry}
      initialVotes={Object.fromEntries(votes.map((vote) => [vote.messageId, vote.isUpvoted]))}
      key={id}
    />
  );
}

function ChatSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
      <Skeleton className="ml-auto h-10 w-2/3" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="ml-auto h-10 w-1/2" />
    </div>
  );
}
