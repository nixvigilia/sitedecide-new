function collectErrorText(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;

  for (let depth = 0; depth < 6 && current != null; depth += 1) {
    if (current instanceof Error) {
      parts.push(current.message);
      current = current.cause;
      continue;
    }
    if (typeof current === "object") {
      const record = current as Record<string, unknown>;
      if (typeof record.message === "string") parts.push(record.message);
      if (typeof record.code === "string") parts.push(record.code);
      if (typeof record.statusCode === "number") parts.push(String(record.statusCode));
      if (typeof record.status === "number") parts.push(String(record.status));
      break;
    }
    parts.push(String(current));
    break;
  }

  return parts.join(" ");
}

/** True when an LLM provider error indicates exhausted credits or billing limits. */
export function isAiBudgetError(error: unknown): boolean {
  const text = collectErrorText(error).toLowerCase();
  if (!text) return false;

  const budgetPhrases = [
    "insufficient_quota",
    "exceeded your current quota",
    "insufficient balance",
    "insufficient funds",
    "insufficient credit",
    "out of credits",
    "credit balance",
    "payment required",
    "billing hard limit",
    "add funds",
    "top up",
  ];

  if (budgetPhrases.some((phrase) => text.includes(phrase))) {
    return true;
  }

  if (/\b402\b/.test(text)) return true;

  return /\b429\b/.test(text) && text.includes("quota");
}
