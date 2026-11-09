"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: "space_dashboard" },
  { href: "/dashboard/chat", label: "Assistant", icon: "forum" },
  { href: "/dashboard/analyses", label: "Saved analyses", icon: "bookmarks" },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === href : pathname.startsWith(href);
}

export function NavLinks({ compact = false, tone = "light" }: { compact?: boolean; tone?: "light" | "dark" }) {
  const pathname = usePathname();
  const dark = tone === "dark";
  return (
    <nav className={cn("flex", compact ? "gap-1" : "flex-col gap-1")}>
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            aria-label={compact ? item.label : undefined}
            className={cn(
              "flex items-center gap-2.5 text-[13px] leading-[18px] font-semibold transition-colors",
              compact ? "size-9 justify-center rounded-full" : "rounded-full px-3 py-2",
              dark
                ? active
                  ? "bg-[#3b66f5] text-white"
                  : "text-[#cbd5e1] hover:bg-[#1e293b] hover:text-[#f8fafc]"
                : active
                  ? "bg-[#e8eeff] text-[#1d3bbd]"
                  : "text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a]",
            )}
            href={item.href}
            key={item.href}
          >
            <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
            {compact ? null : item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavLinksFallback({ compact = false, tone = "light" }: { compact?: boolean; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <nav className={cn("flex", compact ? "gap-1" : "flex-col gap-1")}>
      {NAV_ITEMS.map((item) => (
        <Link
          aria-label={compact ? item.label : undefined}
          className={cn(
            "flex items-center gap-2.5 text-[13px] leading-[18px] font-semibold",
            compact ? "size-9 justify-center rounded-full" : "rounded-full px-3 py-2",
            dark ? "text-[#cbd5e1]" : "text-[#475569]",
          )}
          href={item.href}
          key={item.href}
        >
          <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
          {compact ? null : item.label}
        </Link>
      ))}
    </nav>
  );
}
