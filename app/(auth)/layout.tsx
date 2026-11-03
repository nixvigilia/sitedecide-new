import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-16 overflow-hidden bg-gradient-to-b from-surface-container-low via-white to-white">
      <div className="absolute top-0 inset-x-0 h-96 bg-[radial-gradient(#c6e7ff_1px,transparent_1px)] [background-size:24px_24px] opacity-50 pointer-events-none" />
      <div className="absolute -top-16 -right-16 w-80 h-80 rounded-full bg-secondary-fixed/70 blur-3xl pointer-events-none" />

      <Link className="relative mb-8 flex items-center gap-3" href="/">
        <Image
          alt="SiteDecide Logo"
          className="h-8 w-auto object-contain"
          height={32}
          src="/sitedecide-logo.png"
          width={32}
        />
        <span className="font-headline-sm text-lg font-bold text-primary tracking-tight">
          SiteDecide
        </span>
      </Link>

      <div className="relative w-full max-w-md rounded-xl border border-primary/8 bg-white p-6 sm:p-8 shadow-level-2">
        {children}
      </div>
    </div>
  );
}
