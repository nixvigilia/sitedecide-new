import type { Metadata } from "next";

import { Suspense } from "react";

import { setUserSearchCountry } from "@/app/actions/profile";
import { NewChat } from "@/components/chat/new-chat";
import { requireUser } from "@/lib/auth";
import { findProfileSearchCountryCode } from "@/lib/data/user";
import { resolveBusinessCategoryId } from "@/lib/map/categories";
import { normalizeCountryCode } from "@/lib/map/countries";
import { cleanPreviewAddress } from "@/lib/preview-address";

export const metadata: Metadata = {
  title: "Assistant - SiteDecide",
};

export default function NewChatPage({
  searchParams,
}: {
  searchParams: Promise<{ address?: string; category?: string; country?: string }>;
}) {
  return (
    <Suspense>
      <NewChatLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function NewChatLoader({
  searchParams,
}: {
  searchParams: Promise<{ address?: string; category?: string; country?: string }>;
}) {
  const user = await requireUser();
  const [{ address, category, country }, savedCountry] = await Promise.all([
    searchParams,
    findProfileSearchCountryCode(user.id),
  ]);
  const fromPreview = normalizeCountryCode(country);
  if (fromPreview && fromPreview !== savedCountry) {
    await setUserSearchCountry(fromPreview);
  }
  return (
    <NewChat
      initialAddress={cleanPreviewAddress(address)}
      initialBusinessCategory={resolveBusinessCategoryId(category)}
      initialSearchCountry={fromPreview ?? savedCountry}
    />
  );
}
