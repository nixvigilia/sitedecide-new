"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { toast } from "sonner";

import { deleteChat, listMyChats } from "@/app/actions/chat";
import { onChatsChanged } from "@/components/dashboard/chat-events";
import type { ChatSummary } from "@/lib/data/chat";
import { cn } from "@/lib/utils";

export function ChatHistory({ initialChats }: { initialChats: ChatSummary[] }) {
  const [chats, setChats] = useState(initialChats);
  const [, startTransition] = useTransition();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(
    () =>
      onChatsChanged(() => {
        startTransition(async () => setChats(await listMyChats()));
      }),
    [],
  );

  function remove(chatId: string) {
    const isActive = pathname === `/dashboard/chat/${chatId}`;
    const previous = chats;
    setChats((current) => current.filter((chat) => chat.id !== chatId));
    startTransition(async () => {
      try {
        await deleteChat(chatId);
        toast.success("Conversation deleted.");
        if (isActive) router.push("/dashboard/chat");
      } catch {
        setChats(previous);
        toast.error("Couldn't delete that conversation.");
      }
    });
  }

  if (chats.length === 0) {
    return (
      <p className="px-3 py-2 text-xs text-outline">
        Your conversations will appear here.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-0.5">
      {chats.map((chat) => {
        const isActive = pathname === `/dashboard/chat/${chat.id}`;
        return (
          <li className="group relative" key={chat.id}>
            <Link
              className={cn(
                "block truncate rounded-lg py-2 pl-3 pr-9 text-sm text-slate hover:bg-surface-container-low hover:text-primary",
                isActive && "bg-surface-container-low font-semibold text-primary",
              )}
              href={`/dashboard/chat/${chat.id}`}
            >
              {chat.title}
            </Link>
            <button
              aria-label={`Delete ${chat.title}`}
              className="absolute right-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-outline opacity-0 hover:bg-white hover:text-error focus:opacity-100 group-hover:opacity-100"
              onClick={() => remove(chat.id)}
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">delete</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
