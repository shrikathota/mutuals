import Link from "next/link";
import { Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Brand() {
  return <Link href="/" aria-label="Mutuals home" className="inline-flex min-h-11 items-center gap-2 font-serif text-[1.75rem] font-semibold leading-none tracking-tight text-primary">
    <Sprout className="size-5 text-ring" aria-hidden="true" /> mutuals.
  </Link>;
}

export function Navbar() {
  const demo = process.env.MUTUALS_DEMO_MODE === "true";
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-3 sm:px-8">
        <Brand />
        <nav aria-label="Main navigation" className="flex gap-1 sm:gap-3">
          <Button asChild variant="ghost"><Link href="/login">Sign in</Link></Button>
          <Button asChild><Link href={demo ? "/demo" : "/register"}>{demo ? "Evaluator demo" : "Join"}</Link></Button>
        </nav>
      </div>
    </header>
  );
}
