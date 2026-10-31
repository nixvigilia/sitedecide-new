"use client";

import { FormEvent, useState, useTransition } from "react";

import { submitLaunchNotify } from "@/app/actions/notify";

export function NotifyForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await submitLaunchNotify(email);
      if (result.ok) {
        setSubmitted(true);
        setEmail("");
        return;
      }
      setError(result.error);
    });
  }

  return (
    <div className="w-full max-w-md flex flex-col gap-space-xs">
      <form
        className="flex flex-col sm:flex-row items-stretch gap-space-xs"
        onSubmit={handleSubmit}
      >
        <div className="relative grow">
          <label className="sr-only" htmlFor="launch-email">
            Email address for a SiteDecide launch notice
          </label>
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-text-muted text-[18px]">
            mail
          </span>
          <input
            autoComplete="email"
            className="w-full h-11 pl-9 pr-3 rounded-lg bg-[#121722] border border-[#2A3448] font-body-sm text-body-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container shadow-inner disabled:opacity-60"
            disabled={isPending || submitted}
            id="launch-email"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter email for launch notification..."
            required
            type="email"
            value={email}
          />
        </div>
        <button
          className="h-11 px-space-xl rounded-lg bg-primary-container text-[#002830] font-label-md text-label-md font-semibold hover:bg-white hover:text-black transition-all flex items-center justify-center gap-space-xs whitespace-nowrap shadow-[0_0_20px_rgba(0,229,255,0.35)] disabled:opacity-60 disabled:pointer-events-none"
          disabled={isPending || submitted}
          type="submit"
        >
          <span>{isPending ? "Sending…" : "Get Notified at Launch"}</span>
          {!isPending ? (
            <span className="material-symbols-outlined text-[16px]">
              arrow_forward
            </span>
          ) : null}
        </button>
      </form>
      {submitted ? (
        <p className="font-data-mono-sm text-data-mono-sm text-cyan-400 pt-1 flex items-center justify-center gap-1.5">
          <span className="material-symbols-outlined text-[15px] text-emerald-400">
            check_circle
          </span>
          <span>
            You&apos;re on the list. We&apos;ll notify you as soon as SiteDecide
            launches.
          </span>
        </p>
      ) : null}
      {error ? (
        <p className="font-data-mono-sm text-data-mono-sm text-status-error pt-1 text-center">
          {error}
        </p>
      ) : null}
    </div>
  );
}
