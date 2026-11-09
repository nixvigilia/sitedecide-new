"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin/monitoring", label: "Overview", icon: "monitoring" },
  { href: "/admin/monitoring/activity", label: "Activity", icon: "history" },
  { href: "/admin/monitoring/security", label: "Security", icon: "shield" },
  { href: "/admin/monitoring/errors", label: "Errors", icon: "error" },
  { href: "/admin/monitoring/access", label: "Access", icon: "admin_panel_settings" },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/admin/monitoring" ? pathname === href : pathname.startsWith(href);
}

export function AdminNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  return (
    <nav className={cn("flex", compact ? "gap-1" : "flex-col gap-0.5")}>
      {ITEMS.map((item) => (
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
