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
        <div className="flex items-center justify-between gap-3 rounded-lg border border-sky/30 bg-sky/8 px-3 py-2 text-xs text-primary">
          <span className="flex min-w-0 items-center gap-2">
            <span className="size-2 shrink-0 animate-pulse rounded-full bg-sky" />
            <span className="truncate font-semibold">Working on your answer. You can keep this open.</span>
          </span>
          <button
            className="shrink-0 rounded-md px-2 py-1 font-semibold text-outline hover:bg-white hover:text-primary"
            onClick={onStop}
            type="button"
          >
            Cancel
          </button>
        </div>
      ) : null}
      <form
        className="flex items-end gap-2 rounded-xl border border-primary/10 bg-white p-2 pl-4 shadow-level-2 focus-within:border-sky/50"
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
