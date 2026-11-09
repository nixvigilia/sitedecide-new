import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";

import {
  extractCsvText,
  extractPdfText,
  extractSpreadsheetText,
  selectPdfStatisticPages,
  researchDocumentKind,
  UnreadableSourceError,
} from "@/lib/site-context/source-document";

function minimalPdf(text: string) {
  const stream = `BT /F1 12 Tf 72 720 Td (${text.replace(/[()\\]/g, "")}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefAt = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (let index = 1; index < offsets.length; index += 1) {
    body += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;
  return new TextEncoder().encode(body);
}

function workbook() {
  const shared = `<?xml version="1.0" encoding="UTF-8"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <si><t>Imus</t></si>
  <si><t>residents</t></si>
</sst>`;
  const sheet = `<?xml version="1.0" encoding="UTF-8"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    <row r="1">
      <c r="A1" t="s"><v>0</v></c>
      <c r="B1"><v>496794</v></c>
      <c r="C1" t="s"><v>1</v></c>
    </row>
  </sheetData>
</worksheet>`;
  return zipSync({
    "xl/sharedStrings.xml": strToU8(shared),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
  });
}

describe("researchDocumentKind", () => {
  it("reads the content type before the file name", () => {
    expect(researchDocumentKind("https://psa.gov.ph/report.pdf", "text/html")).toBe("html");
    expect(researchDocumentKind("https://psa.gov.ph/report", "application/pdf")).toBe("pdf");
    expect(researchDocumentKind("https://psa.gov.ph/table.csv", null)).toBe("csv");
    expect(researchDocumentKind("https://psa.gov.ph/table.xlsx", "application/octet-stream")).toBe("spreadsheet");
  });
});

describe("extractCsvText", () => {
  it("keeps table text, including a byte-order mark", () => {
    expect(extractCsvText(new TextEncoder().encode("\uFEFFplace,population\nImus,496794\n"))).toContain("Imus,496794");
  });
});

describe("extractSpreadsheetText", () => {
  it("reads shared strings and numeric cells", () => {
    expect(extractSpreadsheetText(workbook())).toContain("Imus 496794 residents");
  });

  it("reports an unreadable spreadsheet instead of an empty table", () => {
    expect(() => extractSpreadsheetText(Uint8Array.from([1, 2, 3]))).toThrow(UnreadableSourceError);
  });
});

describe("selectPdfStatisticPages", () => {
  it("keeps the opening pages and later pages that state a population figure", () => {
    const text = selectPdfStatisticPages([
      "Cavite Ecological Profile",
      "Contents",
      "road projects and flood control",
      "Cavite population 4,344,829 residents",
    ]);
    expect(text).toContain("Cavite Ecological Profile");
    expect(text).toContain("4,344,829");
    expect(text).not.toContain("flood control");
  });
});

describe("extractPdfText", () => {
  it("reads a text population figure from a PDF", async () => {
    const text = await extractPdfText(minimalPdf("Imus population 496794"));
    expect(text).toContain("496794");
    expect(text.toLowerCase()).toContain("imus");
  }, 60_000);

  it("reports a PDF that cannot be read", async () => {
    await expect(extractPdfText(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0]))).rejects.toBeInstanceOf(
      UnreadableSourceError,
    );
  });
});
