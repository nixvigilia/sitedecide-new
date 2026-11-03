import { redactString } from "@/lib/logging/redact";

export type DescribedError = {
  errorName: string | null;
  errorCode: string | null;
  message: string;
  stack: string | null;
};

function readCode(error: Error): string | null {
  if (!("code" in error)) return null;
  const code = (error as { code?: unknown }).code;
  if (typeof code === "string" || typeof code === "number") return String(code).slice(0, 64);
  return null;
}

export function describeError(error: unknown): DescribedError {
  if (error instanceof Error) {
    return {
      errorName: error.name.slice(0, 128),
      errorCode: readCode(error),
      message: redactString(error.message || error.name, 2_000),
      stack: error.stack ? redactString(error.stack, 8_000) : null,
    };
  }
  return {
    errorName: null,
    errorCode: null,
    message: redactString(typeof error === "string" ? error : "Unexpected error", 2_000),
    stack: null,
  };
}
