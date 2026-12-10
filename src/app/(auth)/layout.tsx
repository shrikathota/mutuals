import type { ReactNode } from "react";
import { Brand } from "@/components/layout/navbar";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <>
    <header className="mx-auto max-w-6xl px-5 py-4 sm:px-8"><Brand /></header>
    <main id="content" className="mx-auto max-w-lg px-5 pb-16 pt-5 sm:pt-10">
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-9">{children}</section>
    </main>
  </>;
}
