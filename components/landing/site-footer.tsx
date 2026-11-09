import Link from "next/link";

import { BrandMark } from "@/components/landing/brand-mark";

const columns = [
  {
    title: "Platform",
    links: [
      { href: "/#features", label: "Features" },
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#analyze", label: "Analyze a location" },
    ],
  },
  {
    title: "Product",
    links: [
      { href: "/#faq", label: "FAQ" },
      { href: "/dashboard/analyses", label: "Saved analyses" },
      { href: "mailto:hello@sitedecide.com", label: "Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="w-full bg-[#020617] pt-24 pb-16 text-[#cbd5e1]">
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-10 pb-16 md:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-4 pr-0 lg:col-span-2 lg:pr-10">
            <BrandMark href="/" size={28} />
            <p className="max-w-sm text-[14px] leading-[22px]">
              See what's around a business location, who might visit, and whether the area is worth considering before you commit.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#1e293b] px-4 py-1 text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#3b66f5] uppercase">
              <span className="size-2 rounded-full bg-[#3b66f5]" />
              Location analysis
            </div>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="mb-4 text-[13px] leading-[18px] font-semibold tracking-[0.08em] text-[#f8fafc] uppercase">
                {column.title}
              </h2>
              <ul className="space-y-2 text-[14px] leading-[22px]">
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith("mailto:") ? (
                      <a className="transition-colors hover:text-[#f8fafc]" href={link.href}>
                        {link.label}
                      </a>
                    ) : (
                      <Link className="transition-colors hover:text-[#f8fafc]" href={link.href}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center justify-between gap-4 rounded-[2rem] bg-[#1e293b]/30 px-6 py-4 text-[12px] leading-[18px] md:flex-row">
          <p>© 2026 SiteDecide. All rights reserved.</p>
          <a className="hover:text-[#f8fafc]" href="mailto:hello@sitedecide.com">
            hello@sitedecide.com
          </a>
        </div>
      </div>
    </footer>
  );
}
