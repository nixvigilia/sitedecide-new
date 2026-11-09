import "server-only";

import { isAiBudgetError } from "@/lib/ai/is-budget-error";
import { getAiChatProvider } from "@/lib/ai/provider";
import { sendAiBudgetAlert } from "@/lib/email/send-ai-budget-alert";
import { recordApp } from "@/lib/logging/record";

export async function notifyAiBudgetIfNeeded(
  error: unknown,
  context?: { chatId?: string },
) {
  if (!isAiBudgetError(error)) return;

  const detail = error instanceof Error ? error.message : String(error);

  try {
    await sendAiBudgetAlert({
      provider: getAiChatProvider(),
      detail,
      chatId: context?.chatId,
    });
  } catch (alertError) {
    await recordApp({
      level: "error",
      service: "resend",
      error: alertError,
      metadata: { operation: "ai_budget_alert" },
    });
  }
}
