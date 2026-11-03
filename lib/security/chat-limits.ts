/** Reject chat posts larger than this before they reach the model. */
export const MAX_CHAT_BODY_BYTES = 64 * 1024;

/** User messages stored for this account inside the rolling window. */
export const MAX_USER_MESSAGES_PER_HOUR = 120;

export const CHAT_RATE_WINDOW_MS = 60 * 60 * 1000;

export function isChatBodyTooLarge(request: Request, rawBody: string) {
  const header = request.headers.get("content-length");
  if (header) {
    const length = Number(header);
    if (Number.isFinite(length) && length > MAX_CHAT_BODY_BYTES) return true;
  }
  return new TextEncoder().encode(rawBody).byteLength > MAX_CHAT_BODY_BYTES;
}
