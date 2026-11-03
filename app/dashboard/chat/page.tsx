import type { Metadata } from "next";

import { Suspense } from "react";

import { NewChat } from "@/components/chat/new-chat";
import { requireUser } from "@/lib/auth";
import { findProfileSearchCountryCode } from "@/lib/data/user";

export const metadata: Metadata = {
  title: "Assistant - SiteDecide",
};

export default function NewChatPage() {
  return (
    <Suspense>
      <NewChatLoader />
    </Suspense>
  );
}

async function NewChatLoader() {
  const user = await requireUser();
  const initialSearchCountry = await findProfileSearchCountryCode(user.id);
  return <NewChat initialSearchCountry={initialSearchCountry} />;
}
