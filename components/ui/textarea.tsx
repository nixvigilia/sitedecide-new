import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "w-full resize-none bg-transparent text-sm text-primary placeholder:text-outline focus:outline-none disabled:opacity-60",
        className,
      )}
      data-slot="textarea"
      {...props}
    />
  );
}

export { Textarea };
