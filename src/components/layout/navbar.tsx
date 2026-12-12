import Link from "next/link";
import { LogOut, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readSignedInAccount } from "@/lib/auth/account";
import { logout } from "@/lib/auth/actions";

export function Brand() {
  return <Link href="/" aria-label="Mutuals home" className="inline-flex min-h-11 items-center gap-2 font-serif text-[1.75rem] font-semibold leading-none tracking-tight text-primary">
    <Sprout className="size-5 text-ring" aria-hidden="true" /> mutuals.
  </Link>;
}

export async function Navbar() {
  const account = await readSignedInAccount();
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-3 sm:px-8">
        <Brand />
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1 sm:gap-3">
          {account ? <>
            <Button asChild><Link href={account.destination}>{account.label}</Link></Button>
            <form action={logout}><Button variant="ghost" type="submit"><LogOut aria-hidden="true" /> Sign out</Button></form>
          </> : <>
            <Button asChild variant="ghost"><Link href="/login">Sign in</Link></Button>
            <Button asChild><Link href="/register">Sign up</Link></Button>
          </>}
        </nav>
      </div>
    </header>
  );
}
