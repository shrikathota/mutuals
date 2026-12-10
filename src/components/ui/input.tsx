import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input data-slot="input" className={cn(
    "min-h-12 w-full rounded-xl border border-border bg-card px-3.5 text-base aria-invalid:border-destructive",
    className,
  )} {...props} />;
}
