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

export function NavLinks({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  return (
    <nav className={cn("flex", compact ? "gap-1" : "flex-col gap-0.5")}>
      {NAV_ITEMS.map((item) => (
        <Link
          aria-label={compact ? item.label : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-lg text-sm text-slate hover:bg-surface-container-low hover:text-primary",
            compact ? "size-9 justify-center" : "px-3 py-2",
            isActive(pathname, item.href) && "bg-surface-container-low font-semibold text-primary",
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

export function NavLinksFallback({ compact = false }: { compact?: boolean }) {
  return (
    <nav className={cn("flex", compact ? "gap-1" : "flex-col gap-0.5")}>
      {NAV_ITEMS.map((item) => (
        <Link
          aria-label={compact ? item.label : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-lg text-sm text-slate",
            compact ? "size-9 justify-center" : "px-3 py-2",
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
