"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { toast } from "sonner";

import { deleteChat, listMyChats } from "@/app/actions/chat";
import { onChatsChanged } from "@/components/dashboard/chat-events";
import type { ChatSummary } from "@/lib/data/chat";
import { cn } from "@/lib/utils";

export function ChatHistory({
  initialChats,
  tone = "light",
}: {
  initialChats: ChatSummary[];
  tone?: "light" | "dark";
}) {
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

  const dark = tone === "dark";

  if (chats.length === 0) {
    return (
      <p className={cn("px-3 py-2 text-xs", dark ? "text-[#94a3b8]" : "text-outline")}>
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
                "block truncate rounded-full py-2 pl-3 pr-9 text-xs",
                dark
                  ? "text-[#cbd5e1] hover:bg-[#1e293b] hover:text-[#f8fafc]"
                  : "text-slate hover:bg-canvas/60 hover:text-ink",
                isActive &&
                  (dark
                    ? "bg-[#1e293b] font-semibold text-[#f8fafc]"
                    : "border border-ink/10 bg-canvas font-medium text-ink"),
              )}
              href={`/dashboard/chat/${chat.id}`}
            >
              {chat.title}
            </Link>
            <button
              aria-label={`Delete ${chat.title}`}
              className={cn(
                "absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-full opacity-0 focus:opacity-100 group-hover:opacity-100",
                dark
                  ? "text-[#94a3b8] hover:bg-[#334155] hover:text-[#f8fafc]"
                  : "text-outline hover:bg-white hover:text-error",
              )}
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
