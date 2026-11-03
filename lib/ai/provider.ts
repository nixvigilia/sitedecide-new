import "server-only";

export type AiChatProvider = "openai" | "neuralwatt";

export function getAiChatProvider(): AiChatProvider {
  const value = process.env.AI_PROVIDER?.trim().toLowerCase();
  return value === "neuralwatt" ? "neuralwatt" : "openai";
}

export function isOpenAiChatProvider() {
  return getAiChatProvider() === "openai";
}
