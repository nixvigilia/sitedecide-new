import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-lg border border-slate/20 bg-white px-3 text-sm text-primary shadow-level-1 placeholder:text-outline focus:border-sky focus:outline-none focus:ring-[3px] focus:ring-sky/15 disabled:opacity-60",
        className,
      )}
      data-slot="input"
      type={type}
      {...props}
    />
  );
}

export { Input };
