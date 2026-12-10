import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function InvalidLink() {
  return <>
    <h1 className="text-4xl">This link can’t be used</h1>
    <p className="my-4 text-muted">The link may have expired or already been used. Sign in or request a new password reset link.</p>
    <div className="flex flex-wrap gap-2">
      <Button asChild><Link href="/login">Sign in</Link></Button>
      <Button asChild variant="outline"><Link href="/forgot-password">Request a reset link</Link></Button>
    </div>
  </>;
}
