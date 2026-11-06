import "server-only";

import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { openai } from "@ai-sdk/openai";

import { getAiChatProvider } from "@/lib/ai/provider";

const OPENAI_CHAT_MODEL = process.env.OPENAI_CHAT_MODEL ?? "gpt-4.1-mini";
const NEURALWATT_CHAT_MODEL = process.env.NEURALWATT_API_MODEL ?? "deepseek-v4.1-flash";
const NEURALWATT_BASE_URL = process.env.NEURALWATT_BASE_URL ?? "https://api.neuralwatt.com/v1";

export function getChatModel() {
  if (getAiChatProvider() === "neuralwatt") {
    const apiKey = process.env.NEURALWATT_API_KEY;
    if (!apiKey) {
      throw new Error("NEURALWATT_API_KEY is required when AI_PROVIDER=neuralwatt.");
    }
    const neuralwatt = createOpenAICompatible({
      name: "neuralwatt",
      baseURL: NEURALWATT_BASE_URL,
      apiKey,
      supportsStructuredOutputs: true,
    });
    return neuralwatt.chatModel(NEURALWATT_CHAT_MODEL);
  }

  return openai(OPENAI_CHAT_MODEL);
}
