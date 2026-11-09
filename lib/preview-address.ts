const MAX_LENGTH = 160;

/** Keep a visitor-typed address safe to put in a URL and on the sample page. */
export function cleanPreviewAddress(value: string | undefined | null) {
  if (!value) return "";
  const cleaned = value.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, MAX_LENGTH);
}
