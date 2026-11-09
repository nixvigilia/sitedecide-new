"use client";

import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

/** New form instance on every arrival, so a previous signup result cannot reopen. */
export function AuthPageSlot({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [seenPath, setSeenPath] = useState(pathname);
  const [visit, setVisit] = useState(0);

  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setVisit((current) => current + 1);
  }

  return <div key={`${pathname}-${visit}`}>{children}</div>;
}
