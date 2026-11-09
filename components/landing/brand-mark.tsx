import Image from "next/image";
import Link from "next/link";

export function BrandMark({ href = "/#overview", size = 32 }: { href?: string; size?: number }) {
  return (
    <Link className="flex min-w-0 items-center gap-2.5 text-[#f8fafc]" href={href}>
      <Image
        alt=""
        className="shrink-0"
        height={size}
        priority
        src="/sitedecide-logo.png"
        width={size}
      />
      <span className="truncate text-[20px] leading-7 font-bold tracking-tight">
        Site<span className="text-[#3b66f5]">Decide</span>
      </span>
    </Link>
  );
}
