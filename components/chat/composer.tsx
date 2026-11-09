"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type ComposerProps = {
  isBusy: boolean;
  enabled: boolean;
  placeholder: string;
  onSend: (text: string) => void;
  onStop: () => void;
};

export function Composer({ isBusy, enabled, placeholder, onSend, onStop }: ComposerProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const text = value.trim();
    if (!text || isBusy || !enabled) return;
    onSend(text);
    setValue("");
    textareaRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {isBusy ? (
        <div className="flex items-center justify-between gap-3 rounded-full bg-[#e8eeff] px-4 py-2 text-[13px] leading-[18px] text-[#1d3bbd]">
          <span className="flex min-w-0 items-center gap-2">
            <span className="size-2 shrink-0 animate-pulse rounded-full bg-[#3b66f5]" />
            <span className="truncate font-semibold">Working on your answer. You can keep this open.</span>
          </span>
          <button
            className="shrink-0 rounded-full px-3 py-1 font-semibold text-[#1d3bbd] hover:bg-white"
            onClick={onStop}
            type="button"
          >
            Cancel
          </button>
        </div>
      ) : null}
      <form
        className="flex items-end gap-2 rounded-[1.75rem] border border-[#e2e8f0] bg-white p-2 pl-5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] focus-within:border-[#3b66f5]"
        onSubmit={submit}
      >
        <label className="sr-only" htmlFor="chat-input">
          Message the SiteDecide assistant
        </label>
        <Textarea
          className="field-sizing-content max-h-48 min-h-10 py-2.5"
          disabled={isBusy}
          id="chat-input"
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={isBusy ? "Answer in progress…" : placeholder}
          ref={textareaRef}
          rows={1}
          value={value}
        />
        <Button
          aria-label="Send message"
          className="rounded-full bg-[#3b66f5] text-white hover:bg-[#254be3]"
          disabled={isBusy || !enabled || !value.trim()}
          size="icon"
          type="submit"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_upward</span>
        </Button>
      </form>
    </div>
  );
}
