import Link from "next/link";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/actions";

export function SignedInNotice({ account }: { account: { email: string; destination: string; label: string } }) {
  return <>
    <h1 className="text-4xl">You’re already signed in</h1>
    <p className="my-4 text-muted">Signed in as <span className="font-semibold text-primary">{account.email}</span>.
      {account.destination === "/onboarding" && " Your profile isn’t finished yet."} To use a different account, sign out first.</p>
    <div className="flex flex-wrap gap-3">
      <Button asChild><Link href={account.destination}>{account.label}</Link></Button>
      <form action={logout}><Button variant="outline" type="submit"><LogOut aria-hidden="true" /> Sign out</Button></form>
    </div>
  </>;
}
