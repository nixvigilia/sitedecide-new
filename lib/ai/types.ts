import type { InferUITools, UIMessage } from "ai";

import type { createSiteDecideTools } from "@/lib/ai/tools";

export type SiteDecideTools = ReturnType<typeof createSiteDecideTools>;

export type SiteDecideUIMessage = UIMessage<
  never,
  never,
  InferUITools<SiteDecideTools>
>;
