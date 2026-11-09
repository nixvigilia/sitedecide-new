import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export function LegalPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-b border-primary/6 shadow-level-1">
        <div className="h-16 w-full max-w-3xl mx-auto px-6 flex items-center justify-between">
          <Link className="flex items-center gap-3" href="/">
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
          <nav className="flex items-center gap-4 text-xs font-medium text-slate">
            <Link className="hover:text-sky transition-colors" href="/terms">
              Terms
            </Link>
            <Link className="hover:text-sky transition-colors" href="/privacy">
              Privacy
            </Link>
          </nav>
        </div>
      </header>

      <main className="w-full pt-16 bg-white min-h-[calc(100vh-8rem)]">
        <article className="max-w-3xl mx-auto px-6 py-12 sm:py-16">
          <p className="text-xs uppercase tracking-widest font-bold text-sky">
            SiteDecide
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-headline-xl font-bold text-primary tracking-tight">
            {title}
          </h1>
          <p className="mt-3 text-sm text-slate">Last updated November 3, 2026</p>
          <div className="mt-10 flex flex-col gap-8 text-sm leading-relaxed text-slate [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-primary [&_h2]:tracking-tight [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5 [&_a]:font-medium [&_a]:text-primary [&_a]:underline-offset-2 [&_a]:hover:text-sky [&_a]:hover:underline">
            {children}
          </div>
        </article>
      </main>

      <footer className="w-full bg-white border-t border-primary/6">
        <div className="max-w-3xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate">
          <p>© SiteDecide. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link className="hover:text-sky transition-colors" href="/terms">
              Terms of Use
            </Link>
            <Link className="hover:text-sky transition-colors" href="/privacy">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
