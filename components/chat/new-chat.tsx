"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

import { Chat } from "@/components/chat/chat";
import type { BusinessCategoryId } from "@/lib/map/categories";
import type { IsoCountryCode } from "@/lib/map/countries";

const NEW_CHAT_PATH = "/dashboard/chat";

/**
 * A started chat rewrites the URL to /dashboard/chat/[id] without leaving this
 * page, so returning to /dashboard/chat must remount to start fresh.
 */
export function NewChat({
  initialSearchCountry = null,
  initialAddress = "",
  initialBusinessCategory = null,
}: {
  initialSearchCountry?: IsoCountryCode | null;
  initialAddress?: string;
  initialBusinessCategory?: BusinessCategoryId | null;
}) {
  const pathname = usePathname();
  const [lastPathname, setLastPathname] = useState(pathname);
  const [session, setSession] = useState(0);

  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (pathname === NEW_CHAT_PATH) setSession((value) => value + 1);
  }

  return (
    <Chat
      chatId={null}
      initialAddress={initialAddress}
      initialBusinessCategory={initialBusinessCategory}
      initialMessages={[]}
      initialSearchCountry={initialSearchCountry}
      key={session}
    />
  );
}
