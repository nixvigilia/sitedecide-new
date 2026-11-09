import type { ReactNode } from "react";

export function AuthMessage({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  const className =
    tone === "error"
      ? "rounded-2xl bg-[#ffdad6] px-3 py-2 text-[13px] leading-[18px] text-[#93000a]"
      : "rounded-2xl bg-[#d1fae5] px-3 py-2 text-[13px] leading-[18px] text-[#065f46]";
  return <p className={className}>{children}</p>;
}
