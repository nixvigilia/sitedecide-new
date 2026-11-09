"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function SignupTurnstile({
  resetKey,
  onToken,
}: {
  resetKey: number;
  onToken: (token: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  function render() {
    if (!siteKey || !containerRef.current || widgetIdRef.current !== null || !window.turnstile) return;
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      action: "signup",
      callback: onToken,
      "error-callback": () => onToken(""),
      "expired-callback": () => onToken(""),
    });
  }

  useEffect(() => {
    if (resetKey === 0 || widgetIdRef.current === null) return;
    window.turnstile?.reset(widgetIdRef.current);
    onToken("");
  }, [resetKey, onToken]);

  if (!siteKey) return null;

  return (
    <>
      <Script onReady={render} src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" />
      <div ref={containerRef} />
    </>
  );
}
