import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";

export function Wordmark({
  href = "/#overview",
  mark = 36,
  className,
}: {
  href?: string;
  mark?: number;
  className?: string;
}) {
  return (
    <Link className={cn("flex min-w-0 items-center gap-2.5 text-[#f8fafc]", className)} href={href}>
      <Image
        alt=""
        className="shrink-0 rounded-xl"
        height={mark}
        src="/sitedecide-logo.png"
        width={mark}
      />
      <span className="truncate text-[20px] leading-7 font-bold tracking-tight">
        Site<span className="text-[#3b66f5]">Decide</span>
      </span>
    </Link>
  );
}
