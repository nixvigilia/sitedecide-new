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
    <div className="w-full max-w-md flex flex-col gap-2.5 bg-surface-container-low/80 p-5 rounded-xl border border-primary/8 shadow-level-1">
      <div className="text-left">
        <h2 className="text-sm font-bold text-primary">
          Be the first to explore your next location
        </h2>
        <p className="text-xs text-slate">
          Get early preview access and launch notifications.
        </p>
      </div>
      <form
        className="flex flex-col sm:flex-row items-stretch gap-2"
        onSubmit={handleSubmit}
      >
        <div className="relative flex-grow">
          <label className="sr-only" htmlFor="launch-email">
            Email address for a SiteDecide launch notice
          </label>
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-outline text-[18px]">
            mail
          </span>
          <input
            autoComplete="email"
            className="w-full h-11 pl-9 pr-3 rounded-lg bg-white border border-slate/20 font-body-sm text-sm text-primary placeholder:text-outline focus:outline-none focus:border-sky focus:ring-[3px] focus:ring-sky/15 shadow-level-1 disabled:opacity-60"
            disabled={isPending || submitted}
            id="launch-email"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email address..."
            required
            type="email"
            value={email}
          />
        </div>
        <button
          className="h-11 px-5 rounded-lg bg-primary hover:bg-[#2A3C6B] hover:-translate-y-px text-on-primary text-xs font-semibold transition-all flex items-center justify-center gap-1.5 shadow-level-1 active:scale-95 whitespace-nowrap disabled:opacity-60 disabled:pointer-events-none"
          disabled={isPending || submitted}
          type="submit"
        >
          <span>{isPending ? "Sending…" : "Notify Me at Launch"}</span>
          {!isPending ? (
            <span className="material-symbols-outlined text-[16px]">
              arrow_forward
            </span>
          ) : null}
        </button>
      </form>
      <div className="flex items-center justify-center gap-1.5 text-[11px] text-outline">
        <span className="material-symbols-outlined text-[14px] text-outline">
          lock
        </span>
        <span>No spam. We&apos;ll only let you know when the doors open.</span>
      </div>
      {submitted ? (
        <div className="text-xs text-sage-strong bg-[rgba(91,142,125,0.14)] border border-sage/20 p-2.5 rounded-lg flex items-center justify-center gap-2 mt-1">
          <span className="material-symbols-outlined text-[18px] text-sage">
            check_circle
          </span>
          <span>
            You&apos;re on our priority list! We&apos;ll email you the moment
            SiteDecide launches.
          </span>
        </div>
      ) : null}
      {error ? (
        <p className="text-xs text-error text-center">{error}</p>
      ) : null}
    </div>
  );
}
