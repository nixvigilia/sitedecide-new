"use client";

import "streamdown/styles.css";

import { Streamdown } from "streamdown";

export function Markdown({ children, className }: { children: string; className?: string }) {
  return <Streamdown className={className}>{children}</Streamdown>;
}
