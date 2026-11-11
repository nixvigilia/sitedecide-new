import { unzipSync } from "fflate";

import { recordApp } from "@/lib/logging/record";
import { fetchWithPublicRedirects, SOURCE_FETCH_TIMEOUT_MS } from "@/lib/site-context/source-fetch";
import { normalizeText, parseSourceHtml, type SourcePage } from "@/lib/site-context/source-page";

const HTML_BYTES = 2_000_000;
const DOCUMENT_BYTES = 8_000_000;
/** Provincial profiles are often larger than a spreadsheet. Only statistic pages are kept. */
const PDF_BYTES = 40_000_000;
const PDF_TEXT_CHARS = 80_000;
const TEXT_CHARS = 400_000;
const PDF_STATISTIC_PAGE = /population|census|household|resident|barangay|income|poverty|employment|density/i;

export class UnreadableSourceError extends Error {
  readonly gapKind = "unreadable_source" as const;

  constructor(message: string) {
    super(message);
    this.name = "UnreadableSourceError";
  }
}

export function isUnreadableSourceError(error: unknown): error is UnreadableSourceError {
  return error instanceof UnreadableSourceError || (error instanceof Error && error.name === "UnreadableSourceError");
}

function httpStatusFromMessage(message: string) {
  const match = message.match(/status (\d{3})\b/);
  return match ? Number(match[1]) : null;
}

/** True when the origin blocked or rate-limited a server-side fetch (common on national statistics sites). */
export function isFetchBlockedError(error: unknown) {
  if (!(error instanceof Error)) return false;
  const status = httpStatusFromMessage(error.message);
  return status === 401 || status === 403 || status === 429;
}

export type ResearchDocumentKind = "html" | "pdf" | "csv" | "spreadsheet" | "unknown";

function pathnameOf(url: string) {
  try {
    return new URL(url).pathname.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

/** Classify a response before reading it. Content type wins over a misleading file name. */
export function researchDocumentKind(url: string, contentType: string | null): ResearchDocumentKind {
  const type = (contentType ?? "").split(";")[0].trim().toLowerCase();
  const path = pathnameOf(url);
  if (type.includes("html") || type.includes("xhtml")) return "html";
  if (type.includes("csv") || path.endsWith(".csv")) return "csv";
  if (
    type.includes("spreadsheet") ||
    type.includes("excel") ||
    type === "application/vnd.ms-excel" ||
    path.endsWith(".xlsx") ||
    path.endsWith(".xls")
  ) {
    return "spreadsheet";
  }
  if (type.includes("pdf") || path.endsWith(".pdf")) return "pdf";
  if (type.startsWith("text/") || path.endsWith(".html") || path.endsWith(".htm") || path.endsWith("/")) return "html";
  if (!type && !path.includes(".")) return "html";
  return "unknown";
}

function decodeXml(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function sharedStrings(xml: string) {
  const items: string[] = [];
  for (const block of xml.split(/<si\b/)) {
    const parts = [...block.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((match) => decodeXml(match[1]));
    if (parts.length) items.push(parts.join(""));
  }
  return items;
}

/** Cell text from an xlsx workbook. Older .xls workbooks fail here and stay unreadable. */
export function extractSpreadsheetText(bytes: Uint8Array) {
  let archive: Record<string, Uint8Array>;
  try {
    archive = unzipSync(bytes);
  } catch {
    throw new UnreadableSourceError("the spreadsheet could not be read.");
  }
  const files: Record<string, Uint8Array> = {};
  for (const [name, data] of Object.entries(archive)) files[name.replace(/\\/g, "/")] = data;
  const decoder = new TextDecoder();
  const sharedKey = Object.keys(files).find((name) => name.endsWith("xl/sharedStrings.xml"));
  const strings = sharedKey ? sharedStrings(decoder.decode(files[sharedKey])) : [];
  const sheets = Object.keys(files)
    .filter((name) => /xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort();
  if (!sheets.length) throw new UnreadableSourceError("the spreadsheet has no readable worksheet.");
  const rows: string[] = [];
  for (const sheet of sheets) {
    const xml = decoder.decode(files[sheet]);
    for (const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells: string[] = [];
      for (const cell of row[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
        const attrs = cell[1];
        const body = cell[2];
        const kind = attrs.match(/\bt="([^"]+)"/)?.[1];
        if (kind === "s") {
          const index = Number(body.match(/<v>([\s\S]*?)<\/v>/)?.[1]);
          if (strings[index]) cells.push(strings[index]);
        } else if (kind === "inlineStr") {
          const text = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((match) => decodeXml(match[1])).join("");
          if (text) cells.push(text);
        } else {
          const value = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
          if (value) cells.push(decodeXml(value));
        }
      }
      if (cells.length) rows.push(cells.join(" "));
    }
  }
  if (!rows.length) throw new UnreadableSourceError("the spreadsheet has no readable cells.");
  return rows.join("\n");
}

export function extractCsvText(bytes: Uint8Array) {
  const text = new TextDecoder().decode(bytes).replace(/^\uFEFF/, "").trim();
  if (!text) throw new UnreadableSourceError("the table was empty.");
  return text;
}

/** Keep the opening pages plus later pages that state a demographic figure. The rest of a long profile is unused. */
export function selectPdfStatisticPages(pages: string[]) {
  const chosen: string[] = [];
  let size = 0;
  for (const [index, page] of pages.entries()) {
    const text = page.trim();
    if (!text) continue;
    if (index >= 2 && !PDF_STATISTIC_PAGE.test(text)) continue;
    if (size > 0 && size + text.length > PDF_TEXT_CHARS) break;
    chosen.push(text);
    size += text.length;
  }
  return chosen.join("\n");
}

export async function extractPdfText(bytes: Uint8Array) {
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  if (header !== "%PDF-") throw new UnreadableSourceError("the file is not a readable PDF.");
  try {
    const { extractText } = await import("unpdf");
    const extracted = await extractText(new Uint8Array(bytes), { mergePages: false });
    const text = selectPdfStatisticPages(extracted.text);
    if (!text.trim()) throw new UnreadableSourceError("the PDF has no readable text.");
    return text;
  } catch (error) {
    if (isUnreadableSourceError(error)) throw error;
    throw new UnreadableSourceError("the PDF could not be read.");
  }
}

export async function extractResearchText(bytes: Uint8Array, kind: Exclude<ResearchDocumentKind, "html" | "unknown">) {
  if (kind === "csv") return extractCsvText(bytes);
  if (kind === "spreadsheet") return extractSpreadsheetText(bytes);
  return extractPdfText(bytes);
}

function byteLimit(kind: ResearchDocumentKind) {
  if (kind === "html" || kind === "csv") return HTML_BYTES;
  if (kind === "pdf") return PDF_BYTES;
  return DOCUMENT_BYTES;
}

function logExtraction(input: {
  url: string;
  status: number;
  extractionMethod: "readability" | "strip_tags" | "document";
  extractedCharacters: number;
  extractionDurationMs: number;
}) {
  void recordApp({
    level: "info",
    service: "research.extract",
    message: "page extracted",
    metadata: input,
  });
}

/** Fetch HTML, PDF, CSV, or Excel and return the same page shape the figure check already uses. */
export async function fetchReadableSource(raw: string): Promise<SourcePage> {
  const started = Date.now();
  const { response, finalUrl } = await fetchWithPublicRedirects(raw, { timeoutMs: SOURCE_FETCH_TIMEOUT_MS });
  if (!response.ok) throw new Error(`The source page returned status ${response.status}.`);
  const kind = researchDocumentKind(finalUrl.toString(), response.headers.get("content-type"));
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > byteLimit(kind)) {
    throw new UnreadableSourceError("the publication is too large to read, so its figures are not confirmed.");
  }
  if (kind === "html") {
    const page = parseSourceHtml(new TextDecoder().decode(bytes).slice(0, HTML_BYTES), finalUrl);
    logExtraction({
      url: page.url,
      status: response.status,
      extractionMethod: page.extractionMethod ?? "strip_tags",
      extractedCharacters: page.text.length,
      extractionDurationMs: Date.now() - started,
    });
    return page;
  }
  if (kind === "unknown") {
    throw new UnreadableSourceError("the publication format could not be read, so its figures are not confirmed.");
  }
  const text = normalizeText(await extractResearchText(bytes, kind)).slice(0, TEXT_CHARS);
  logExtraction({
    url: finalUrl.toString(),
    status: response.status,
    extractionMethod: "document",
    extractedCharacters: text.length,
    extractionDurationMs: Date.now() - started,
  });
  return {
    url: finalUrl.toString(),
    hostname: finalUrl.hostname.toLowerCase(),
    title: null,
    publishedAt: null,
    text,
  };
}
