"use client";

import type { ChatStatus } from "ai";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";

import { Message } from "@/components/chat/message";
import { isToolPart } from "@/components/chat/tool-part";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import type { MapView } from "@/lib/map/schema";

type MessagesProps = {
  chatId: string | null;
  messages: SiteDecideUIMessage[];
  status: ChatStatus;
  votes: Record<string, boolean>;
  onShowMap: (view: MapView) => void;
};

export function Messages({ chatId, messages, status, votes, onShowMap }: MessagesProps) {
  const lastMessage = messages.at(-1);
  const waitingOnReply =
    (status === "submitted" || status === "streaming") && !hasVisibleReply(lastMessage);

  return (
    <StickToBottom className="relative min-h-0 flex-1 overflow-y-auto" initial="instant" resize="smooth">
      <StickToBottom.Content className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
        {messages.map((message, index) => (
          <Message
            chatId={chatId}
            initialVote={votes[message.id]}
            isStreaming={status === "streaming" && index === messages.length - 1}
            key={message.id}
            message={message}
            onShowMap={onShowMap}
          />
        ))}
        {waitingOnReply ? <WorkingOnAnswer /> : null}
      </StickToBottom.Content>
      <ScrollToBottomButton />
    </StickToBottom>
  );
}

function hasVisibleReply(message: SiteDecideUIMessage | undefined) {
  if (!message || message.role !== "assistant") return false;
  return message.parts.some((part) => {
    if (part.type === "text") return part.text.trim().length > 0;
    return isToolPart(part) && part.type !== "tool-webSearch" && part.state === "output-available";
  });
}

function WorkingOnAnswer() {
  return (
    <div className="flex gap-3">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary-fixed text-on-secondary-container">
        <span className="material-symbols-outlined animate-pulse text-[16px]">insights</span>
      </div>
      <div className="rounded-xl border border-sky/25 bg-sky/8 px-3 py-2 text-sm text-primary">
        <p className="font-semibold">Working on your answer</p>
        <p className="mt-0.5 text-xs text-slate">Checking the site. This can take a moment.</p>
      </div>
    </div>
  );
}

function ScrollToBottomButton() {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();
  if (isAtBottom) return null;
  return (
    <button
      aria-label="Scroll to latest message"
      className="sticky bottom-3 left-1/2 flex size-8 -translate-x-1/2 items-center justify-center rounded-full border border-primary/10 bg-white text-primary shadow-level-2 hover:text-sky"
      onClick={() => scrollToBottom()}
      type="button"
    >
      <span className="material-symbols-outlined text-[18px]">arrow_downward</span>
    </button>
  );
}
