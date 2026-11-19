"use client";

import "streamdown/styles.css";

import Link from "next/link";
import { memo, useState, useTransition, type ComponentProps } from "react";
import { Streamdown } from "streamdown";

import { toast } from "sonner";

import { voteOnMessage } from "@/app/actions/chat";
import { isToolPart, researchInMessage, ToolPartView } from "@/components/chat/tool-part";
import { WorkingOnAnswerCard } from "@/components/chat/working-on-answer";
import { stripLeakedToolMarkup } from "@/lib/ai/strip-leaked-tool-markup";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import type { MapView } from "@/lib/map/schema";
import { cn } from "@/lib/utils";

type MessageProps = {
  chatId: string | null;
  message: SiteDecideUIMessage;
  isStreaming: boolean;
  showWorkingPlaceholder?: boolean;
  initialVote: boolean | undefined;
  onShowMap: (view: MapView) => void;
};

function MessageView({
  chatId,
  message,
  isStreaming,
  showWorkingPlaceholder = false,
  initialVote,
  onShowMap,
}: MessageProps) {
  if (message.role === "user") {
    const text = message.parts
      .map((part) => (part.type === "text" ? part.text : ""))
      .join("\n");
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-[1.25rem] rounded-tr-md bg-[#3b66f5] px-4 py-2.5 text-sm text-white">
          {text}
        </div>
      </div>
    );
  }

  return (
    <div className="group flex gap-3">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-[#e8eeff] text-[#3b66f5]">
        <span
          className={`material-symbols-outlined text-[16px] ${showWorkingPlaceholder ? "animate-pulse" : ""}`}
        >
          insights
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {showWorkingPlaceholder ? <WorkingOnAnswerCard /> : null}
        {message.parts.map((part, index) => {
          if (showWorkingPlaceholder && part.type === "text" && part.text.trim().length === 0) {
            return null;
          }
          if (part.type === "text") {
            const text = stripLeakedToolMarkup(part.text);
            if (!text) return null;
            return (
              <Streamdown
                className="text-sm leading-relaxed text-on-surface"
                components={{ a: ChatLink }}
                isAnimating={isStreaming}
                key={`${message.id}-text-${index}`}
              >
                {text}
              </Streamdown>
            );
          }
          if (isToolPart(part)) {
            if (part.type === "tool-webSearch") return null;
            return (
              <ToolPartView
                key={part.toolCallId}
                onShowMap={onShowMap}
                part={part}
                researchContext={researchInMessage(message)}
              />
            );
          }
          return null;
        })}
        <SearchStatus parts={message.parts} />
        <References parts={message.parts} />
        {chatId && !isStreaming ? (
          <VoteButtons chatId={chatId} initialVote={initialVote} messageId={message.id} />
        ) : null}
      </div>
    </div>
  );
}

function inAppPath(href: string | undefined) {
  if (!href || !href.startsWith("/") || href.startsWith("//")) return null;
  return href;
}

function ChatLink({ href, children, className, node: _node, ...props }: ComponentProps<"a"> & { node?: unknown }) {
  const path = inAppPath(href);
  if (path) {
    return (
      <Link className={cn("font-medium text-primary underline", className)} href={path}>
        {children}
      </Link>
    );
  }
  return (
    <a
      {...props}
      className={cn("font-medium text-primary underline", className)}
      href={href}
      onClick={(event) => {
        props.onClick?.(event);
        if (event.defaultPrevented || !href) return;
        event.preventDefault();
        const leave = window.confirm(`You're about to visit an external website.\n\n${href}`);
        if (leave) window.open(href, "_blank", "noreferrer");
      }}
      rel="noreferrer"
      target="_blank"
    >
      {children}
    </a>
  );
}

function SearchStatus({ parts }: { parts: SiteDecideUIMessage["parts"] }) {
  const searches = parts.filter((part) => part.type === "tool-webSearch");
  if (searches.length === 0) return null;
  const pending = searches.some((part) => part.state !== "output-available" && part.state !== "output-error");
  const failed = searches.every((part) => part.state === "output-error");
  if (!pending && !failed) return null;
  return (
    <p className="flex items-center gap-2 text-xs text-outline">
      <span className={`material-symbols-outlined text-[16px] text-sky ${pending ? "animate-pulse" : ""}`}>
        {pending ? "travel_explore" : "error"}
      </span>
      {pending ? "Searching public sources…" : "Public sources could not be loaded."}
    </p>
  );
}

function References({ parts }: { parts: SiteDecideUIMessage["parts"] }) {
  const sources = parts.flatMap((part) => {
    if (part.type !== "tool-webSearch" || part.state !== "output-available") return [];
    return (part.output.sources ?? []).flatMap((source) => (source.type === "url" ? [source.url] : []));
  });
  const unique = [...new Set(sources)].slice(0, 8);
  if (unique.length === 0) return null;

  return (
    <section className="rounded-lg border border-primary/8 bg-surface-container-low/60 px-3 py-2">
      <h3 className="text-[11px] font-semibold tracking-wide text-outline uppercase">References</h3>
      <ol className="mt-1.5 flex flex-col gap-1.5">
        {unique.map((url, index) => {
          const parsed = referenceLabel(url);
          return (
            <li key={url}>
              <a
                className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2 rounded-md px-1 py-0.5 hover:bg-white"
                href={url}
                rel="noreferrer"
                target="_blank"
              >
                <span className="text-[11px] font-semibold tabular-nums text-sky">{index + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-primary">{parsed.publisher}</span>
                  <span className="block truncate text-[11px] text-outline">{parsed.detail}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function referenceLabel(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const path = `${parsed.pathname}${parsed.search}`.replace(/\/$/, "");
    return {
      publisher: PUBLISHERS[host] ?? host,
      detail: path && path !== "/" ? path : host,
    };
  } catch {
    return { publisher: url, detail: "Source" };
  }
}

const PUBLISHERS: Record<string, string> = {
  "psa.gov.ph": "Philippine Statistics Authority",
  "openstat.psa.gov.ph": "Philippine Statistics Authority",
  "makati.gov.ph": "Makati City Government",
};

export const Message = memo(MessageView);

function VoteButtons({
  chatId,
  messageId,
  initialVote,
}: {
  chatId: string;
  messageId: string;
  initialVote: boolean | undefined;
}) {
  const [vote, setVote] = useState(initialVote);
  const [isPending, startTransition] = useTransition();

  function cast(isUpvoted: boolean) {
    const previous = vote;
    setVote(isUpvoted);
    startTransition(async () => {
      const result = await voteOnMessage({ chatId, messageId, isUpvoted });
      if (!result.ok) {
        setVote(previous);
        toast.error("Couldn't save that rating.");
        return;
      }
      toast.success(isUpvoted ? "Marked as helpful." : "Marked as not helpful.");
    });
  }

  return (
    <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
      {[
        { value: true, icon: "thumb_up", label: "Helpful" },
        { value: false, icon: "thumb_down", label: "Not helpful" },
      ].map(({ value, icon, label }) => (
        <button
          aria-label={label}
          aria-pressed={vote === value}
          className={cn(
            "flex size-7 items-center justify-center rounded-md text-outline hover:bg-surface-container-low hover:text-primary disabled:opacity-50",
            vote === value && "text-sky",
          )}
          disabled={isPending}
          key={icon}
          onClick={() => cast(value)}
          type="button"
        >
          <span
            className="material-symbols-outlined text-[16px]"
            style={vote === value ? { fontVariationSettings: '"FILL" 1' } : undefined}
          >
            {icon}
          </span>
        </button>
      ))}
    </div>
  );
}
