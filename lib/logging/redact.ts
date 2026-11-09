export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

const MAX_STRING = 500;
const MAX_DEPTH = 6;
const MAX_KEYS = 40;
const MAX_ARRAY = 20;

const SENSITIVE_KEYS = new Set([
  "password",
  "passwd",
  "secret",
  "token",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "cookie",
  "cookies",
  "authorization",
  "apikey",
  "apisecret",
  "credential",
  "credentials",
  "databaseurl",
  "directurl",
  "servicerole",
  "servicerolekey",
  "prompt",
  "prompts",
  "messages",
  "parts",
  "attachments",
  "toolpayload",
  "rawbody",
  "setcookie",
  "stack",
]);

function normalizeKey(key: string) {
  return key.replace(/[-_.\s]/g, "").toLowerCase();
}

export function redactString(value: string, max = MAX_STRING): string {
  const cleaned = value
    .replace(/bearer\s+[a-z0-9\-._~+/]+=*/gi, "bearer [redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/\b(?:sk|pk|rk)_[A-Za-z0-9_]{8,}/g, "[redacted]");
  return cleaned.length > max ? `${cleaned.slice(0, max)}…` : cleaned;
}

export function redact(value: unknown, depth = 0, seen?: WeakSet<object>): JsonValue {
  const objects = seen ?? new WeakSet<object>();
  if (value === null) return null;
  if (typeof value === "string") return redactString(value);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (depth >= MAX_DEPTH) return "[truncated]";
  if (typeof value !== "object") return null;
  if (objects.has(value)) return "[cycle]";
  objects.add(value);

  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY).map((item) => redact(item, depth + 1, objects));
  }

  const output: { [key: string]: JsonValue } = {};
  for (const [key, item] of Object.entries(value).slice(0, MAX_KEYS)) {
    if (SENSITIVE_KEYS.has(normalizeKey(key))) continue;
    output[key] = redact(item, depth + 1, objects);
  }
  return output;
}
