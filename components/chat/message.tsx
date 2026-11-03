"use client";

import "streamdown/styles.css";

import { memo, useState, useTransition } from "react";
import { Streamdown } from "streamdown";

import { voteOnMessage } from "@/app/actions/chat";
import { isToolPart, ToolPartView } from "@/components/chat/tool-part";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import type { MapView } from "@/lib/map/schema";
import { cn } from "@/lib/utils";

type MessageProps = {
  chatId: string | null;
  message: SiteDecideUIMessage;
  isStreaming: boolean;
  initialVote: boolean | undefined;
  onShowMap: (view: MapView) => void;
};

function MessageView({ chatId, message, isStreaming, initialVote, onShowMap }: MessageProps) {
  if (message.role === "user") {
    const text = message.parts
      .map((part) => (part.type === "text" ? part.text : ""))
      .join("\n");
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-on-primary shadow-level-1">
          {text}
        </div>
      </div>
    );
  }

  return (
    <div className="group flex gap-3">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary-fixed text-on-secondary-container">
        <span className="material-symbols-outlined text-[16px]">insights</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {message.parts.map((part, index) => {
          if (part.type === "text") {
            return (
              <Streamdown
                className="text-sm leading-relaxed text-on-surface"
                isAnimating={isStreaming}
                key={`${message.id}-text-${index}`}
              >
                {part.text}
              </Streamdown>
            );
          }
          if (isToolPart(part)) {
            if (part.type === "tool-webSearch") return null;
            return <ToolPartView key={part.toolCallId} onShowMap={onShowMap} part={part} />;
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
      if (!result.ok) setVote(previous);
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
