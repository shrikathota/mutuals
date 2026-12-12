import Link from "next/link";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { MemberShell } from "@/components/layout/member-shell";
import { EventForm } from "@/components/hosting/event-form";
import { EmptyState } from "@/components/ui/states";
import { requireHostAccount } from "@/lib/auth/account";
import { hostFeePercent } from "@/lib/hosting/fees";
import { readHostApplication } from "@/lib/hosting/data";

export const metadata = { title: "Create an event" };

export default async function NewHostEvent() {
  const { supabase, user, organisation } = await requireHostAccount();
  const { application } = await readHostApplication(supabase, user.id);
  const shell = organisation ? "host" : "dashboard";
  const active = organisation ? "new-event" : "hosting";
  if (application?.status !== "approved") return <MemberShell area={shell} active={active}>
    <SectionHeading title="Create an event" description="Only verified hosts can publish events." />
    <EmptyState title="Verification needed">Finish <Link className="font-semibold text-primary underline" href="/host/apply">host verification</Link>.
      You can create events once our team approves it.</EmptyState>
  </MemberShell>;
  const address = [application.address_line, application.address_locality, application.postal_code].filter(Boolean).join(", ");
  return <MemberShell area={shell} active={active}>
    <Link href="/host" className="text-sm font-semibold text-primary underline">Back to hosting</Link>
    <SectionHeading title="Create an event" description={`Published as ${application.display_name}. Mutuals keeps ${hostFeePercent}% of revenue from tickets actually sold.`} />
    <section className="max-w-3xl rounded-3xl border border-border bg-card p-6 sm:p-8">
      <EventForm defaults={{ city: application.city, address }} />
    </section>
  </MemberShell>;
}
