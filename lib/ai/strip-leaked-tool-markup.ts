/** DeepSeek sometimes writes a tool call as DSML text before the real tool part arrives. */
const DSML_START = /<\s*\/?\s*[|｜]\s*DSML\s*[|｜]/i;
const DSML_END = /[|｜]\s*DSML\s*[|｜]\s*>/gi;

export function stripLeakedToolMarkup(text: string) {
  const start = text.search(DSML_START);
  if (start === -1) return text;

  const tail = text.slice(start);
  const endings = [...tail.matchAll(DSML_END)];
  const last = endings.at(-1);
  const end = last ? start + (last.index ?? 0) + last[0].length : text.length;
  return `${text.slice(0, start)}${text.slice(end)}`.replace(/\n{3,}/g, "\n\n").trim();
}
