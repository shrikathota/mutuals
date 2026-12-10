import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Account deleted", robots: { index: false, follow: false } };

export default function AccountDeleted() {
  return <main id="content" className="mx-auto max-w-2xl space-y-5 px-5 py-14">
    <h1 className="text-4xl">Your account has been deleted</h1>
    <p className="text-muted">Your Mutuals account, profile and photo have been removed.</p>
    <Button asChild><Link href="/">Back to Mutuals</Link></Button>
  </main>;
}
