import type { ReactNode } from "react";

import { AuthPageSlot } from "@/components/auth/auth-page-slot";
import { Wordmark } from "@/components/landing/wordmark";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center overflow-x-hidden bg-[#0f172a] px-4 py-10 font-[family-name:var(--font-lexend)] text-[#f8fafc] selection:bg-[#3b66f5] selection:text-white">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[550px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-[#3b66f5]/25 via-[#3b66f5]/10 to-transparent blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 size-[420px] rounded-full bg-[#3b66f5]/10 blur-[120px]" />

      <div className="relative my-auto flex w-full max-w-md flex-col items-center">
        <Wordmark className="mb-8" href="/" />
        <div className="w-full rounded-[2rem] bg-white p-8 text-[#0f172a] shadow-[0_24px_80px_rgba(0,0,0,0.35)] sm:p-10">
          <AuthPageSlot>{children}</AuthPageSlot>
        </div>
      </div>
    </div>
  );
}
