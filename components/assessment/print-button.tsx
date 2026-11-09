"use client";

import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button className="print:hidden" onClick={() => window.print()} type="button" variant="outline">
      <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
      Print or save as PDF
    </Button>
  );
}
