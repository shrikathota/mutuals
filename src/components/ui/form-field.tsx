import type { ComponentProps, ReactNode } from "react";
import { Input } from "./input";

export function FormField({
  id, label, hint, error, ...input
}: ComponentProps<"input"> & { id: string; label: string; hint?: string; error?: ReactNode }) {
  const description = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      <Input {...input} id={id} aria-invalid={Boolean(error)} aria-describedby={description} />
      {error ? <p id={description} className="text-sm text-destructive">{error}</p>
        : hint && <p id={description} className="text-sm text-muted">{hint}</p>}
    </div>
  );
}
