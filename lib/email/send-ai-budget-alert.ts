import { Resend } from "resend";

import type { AiChatProvider } from "@/lib/ai/provider";

const DEFAULT_TO = "hello@sitedecide.com";
const NOTIFY_FROM_EMAIL =
  process.env.NOTIFY_FROM_EMAIL ?? "SiteDecide <onboarding@resend.dev>";

const ALERT_COOLDOWN_MS = 6 * 60 * 60 * 1000;
let lastAlertSentAt = 0;

function alertRecipient(): string | null {
  const dedicated = process.env.AI_BUDGET_ALERT_EMAIL?.trim();
  if (dedicated) return dedicated.toLowerCase();
  const fallback = process.env.NOTIFY_TO_EMAIL?.trim();
  return fallback ? fallback.toLowerCase() : DEFAULT_TO;
}

function providerLabel(provider: AiChatProvider): string {
  return provider === "neuralwatt" ? "NeuralWatt" : "OpenAI";
}

export type SendAiBudgetAlertInput = {
  provider: AiChatProvider;
  detail?: string;
  chatId?: string;
  /** Skip the cooldown (setup / manual test only). */
  force?: boolean;
};

export async function sendAiBudgetAlert(input: SendAiBudgetAlertInput) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  const to = alertRecipient();
  if (!to) {
    throw new Error("AI_BUDGET_ALERT_EMAIL or NOTIFY_TO_EMAIL must be set.");
  }

  const now = Date.now();
  if (!input.force && now - lastAlertSentAt < ALERT_COOLDOWN_MS) {
    return { skipped: true as const };
  }

  const resend = new Resend(apiKey);
  const providerName = providerLabel(input.provider);
  const lines = [
    `SiteDecide could not call ${providerName} because the account may be out of credits or hit a billing limit.`,
    "",
    "Add funds or raise limits in the provider dashboard, then retry chat in the app.",
    "",
    `Provider: ${input.provider}`,
    `Time (UTC): ${new Date().toISOString()}`,
  ];

  if (input.chatId) lines.push(`Chat: ${input.chatId}`);
  if (input.detail?.trim()) {
    lines.push("", "Provider message:", input.detail.trim().slice(0, 500));
  }

  const { error } = await resend.emails.send({
    from: NOTIFY_FROM_EMAIL,
    to: [to],
    subject: `[SiteDecide] Add funds to ${providerName}`,
    text: lines.join("\n"),
  });

  if (error) {
    throw new Error(error.message);
  }

  lastAlertSentAt = now;
  return { skipped: false as const };
}
