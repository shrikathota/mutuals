import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Forbidden() {
  return <main id="content" className="mx-auto max-w-xl px-5 py-16">
    <h1 className="text-4xl">This area is restricted</h1>
    <p className="my-5 text-muted">You need an administrator account to open this page.</p>
    <Button asChild><Link href="/dashboard">Return to Mutuals</Link></Button>
  </main>;
}
