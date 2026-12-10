import type { ReactNode } from "react";
import { AlertCircle, Compass } from "lucide-react";

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-7 sm:p-10">
      <Compass className="mb-4 size-6 text-primary" aria-hidden="true" />
      <h2 className="text-2xl">{title}</h2>
      <div className="mt-2 max-w-lg text-muted">{children}</div>
    </section>
  );
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex gap-2 rounded-xl border border-destructive/30 bg-card px-4 py-3 text-sm text-destructive">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export function LoadingSkeleton() {
  return (
    <div role="status" className="space-y-4 rounded-3xl border border-border bg-card p-8">
      <span className="sr-only">Loading</span>
      <div className="h-7 w-40 rounded bg-secondary motion-safe:animate-pulse" />
      <div className="h-4 w-full rounded bg-secondary motion-safe:animate-pulse" />
      <div className="h-4 w-2/3 rounded bg-secondary motion-safe:animate-pulse" />
    </div>
  );
}
