import "server-only";

import { recordApp } from "@/lib/logging/record";

const TOOL_FAILURE = "That step failed. Try again.";

/** Logs the real error and throws a message safe to show the model and the user. */
export async function runToolSafely<T>(label: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    await recordApp({
      level: "error",
      service: "ai.tool",
      error,
      metadata: { tool: label },
    });
    throw new Error(TOOL_FAILURE);
  }
}
