"use client";

import Link from "next/link";
import { useRef } from "react";

import { BrandMark } from "@/components/landing/brand-mark";

const START_HREF = "/login";

const links = [
  { href: "/#features", label: "Features" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#faq", label: "FAQ" },
] as const;

export function SiteHeader() {
  const menuRef = useRef<HTMLDetailsElement>(null);

  function closeMenu() {
    if (menuRef.current) menuRef.current.open = false;
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-[#0f172a]/80 shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur-xl">
      <div className="mx-auto flex h-20 w-full max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8">
        <BrandMark />

        <nav
          aria-label="Primary"
          className="hidden items-center gap-6 rounded-full bg-[#1e293b]/70 px-4 py-1 backdrop-blur-md lg:flex"
        >
          {links.map((link) => (
            <Link
              className="rounded-full px-4 py-1 text-[13px] leading-[18px] font-semibold tracking-[0.01em] text-[#cbd5e1] transition-colors hover:text-[#f8fafc]"
              href={link.href}
              key={link.href}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <details className="relative lg:hidden" ref={menuRef}>
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-full text-[#f8fafc] hover:bg-[#334155] [&::-webkit-details-marker]:hidden">
              <span className="material-symbols-outlined text-[22px]">menu</span>
              <span className="sr-only">Open menu</span>
            </summary>
            <div className="absolute right-0 mt-2 flex w-48 flex-col rounded-2xl border border-[#475569] bg-[#1e293b] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.35)]">
              {links.map((link) => (
                <Link
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#f8fafc] hover:bg-[#334155]"
                  href={link.href}
                  key={link.href}
                  onClick={closeMenu}
                >
                  {link.label}
                </Link>
              ))}
              <Link
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#f8fafc] hover:bg-[#334155]"
                href="/login"
                onClick={closeMenu}
              >
                Sign in
              </Link>
            </div>
          </details>

          <Link
            className="inline-flex items-center gap-1 rounded-full bg-[#3b66f5] px-4 py-2 text-[13px] leading-[18px] font-semibold tracking-[0.01em] text-[#ffffff] shadow-[0_4px_16px_rgba(59,102,245,0.28)] transition-all duration-200 hover:scale-[1.02] hover:bg-[#254be3] sm:px-6"
            href={START_HREF}
          >
            <span className="hidden sm:inline">Analyze a location</span>
            <span className="sm:hidden">Analyze</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </Link>
          <Link
            aria-label="Sign in"
            className="hidden size-8 shrink-0 items-center justify-center rounded-full bg-[#3b66f5] sm:flex"
            href="/login"
          >
            <span className="material-symbols-outlined text-[18px] text-[#ffffff]">person</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
