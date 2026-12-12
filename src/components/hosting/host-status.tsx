import Link from "next/link";
import { BadgeCheck, Clock, ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import type { HostApplication } from "@/types/database";

export function HostingUnavailable() {
  return <EmptyState title="Hosting isn’t set up yet">Event hosting is not enabled on this Mutuals workspace yet. Check back soon.
    Administrators: apply the host events database migration to turn it on.</EmptyState>;
}

export function HostStatus({ application, organisation }: { application: HostApplication | null; organisation: boolean }) {
  if (!application) return <section className="space-y-3 rounded-3xl border border-border bg-card p-6">
    <h2 className="text-2xl">Get verified to host</h2>
    <p className="max-w-2xl text-sm leading-relaxed text-muted">{organisation
      ? "Clubs and brands verify with an official social link and 1 to 3 proofs of past events, such as an Instagram recap, a Luma or Meetup page, or screenshots. Our team reviews every request."
      : "Tell us the address where you’ll host so our team can verify it. Once approved, you can publish events to the Mutuals feed."}</p>
    <Button asChild><Link href="/host/apply">Start verification</Link></Button>
  </section>;
  if (application.status === "pending") return <section className="flex gap-3 rounded-3xl border border-border bg-card p-6">
    <Clock className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
    <div className="space-y-2"><h2 className="text-2xl">Verification in review</h2>
      <p className="text-sm text-muted">We’ll notify you once our team has reviewed {application.display_name}. You can still update your details.</p>
      <Link href="/host/apply" className="text-sm font-semibold text-primary underline underline-offset-4">Update application</Link></div>
  </section>;
  if (application.status === "rejected") return <section className="flex gap-3 rounded-3xl border border-destructive/30 bg-card p-6">
    <ShieldAlert className="mt-1 size-5 shrink-0 text-destructive" aria-hidden="true" />
    <div className="space-y-2"><h2 className="text-2xl">Verification not approved</h2>
      <p className="whitespace-pre-wrap text-sm">{application.review_note}</p>
      <Button asChild variant="outline"><Link href="/host/apply">Update and resubmit</Link></Button></div>
  </section>;
  return <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-6">
    <div className="flex gap-3"><BadgeCheck className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
      <div><h2 className="text-2xl">Verified {organisation ? "organisation" : "host"}</h2>
        <p className="text-sm text-muted">Your events appear in the Mutuals feed as hosted by {application.display_name}.</p></div></div>
    <Button asChild><Link href="/host/events/new">Create an event</Link></Button>
  </section>;
}
