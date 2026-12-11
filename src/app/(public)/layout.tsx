import type { ReactNode } from "react";
import Link from "next/link";
import { Brand, Navbar } from "@/components/layout/navbar";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <><Navbar />{children}<footer className="border-t border-border bg-card">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
      <Brand />
      <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-primary">
        <Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms</Link><Link href="/guidelines">Community guidelines</Link>
        <Link href="/contact">Contact</Link>{process.env.MUTUALS_DEMO_MODE === "true" && <Link href="/demo">Evaluator demo</Link>}
      </nav>
    </div>
  </footer></>;
}
