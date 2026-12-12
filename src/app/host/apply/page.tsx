import Link from "next/link";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { MemberShell } from "@/components/layout/member-shell";
import { HostApplicationForm } from "@/components/hosting/host-application-form";
import { HostingUnavailable } from "@/components/hosting/host-status";
import { EmptyState } from "@/components/ui/states";
import { requireHostAccount } from "@/lib/auth/account";
import { readHostApplication, signedProofs } from "@/lib/hosting/data";

export const metadata = { title: "Host verification" };

export default async function HostApply() {
  const { supabase, user, organisation } = await requireHostAccount();
  const { ready, application } = await readHostApplication(supabase, user.id);
  const profile = organisation ? null
    : (await supabase.from("profiles").select("display_name,current_city").eq("user_id", user.id).single()).data;
  const shell = organisation ? "host" : "dashboard";
  const active = organisation ? "verification" : "hosting";
  if (!ready) return <MemberShell area={shell} active={active}>
    <SectionHeading title="Host verification" description="Verify your account to host events on Mutuals." />
    <HostingUnavailable />
  </MemberShell>;
  if (application?.status === "approved") return <MemberShell area={shell} active={active}>
    <SectionHeading title="Host verification" description="Your account is verified." />
    <EmptyState title="You’re a verified host">Create events from your <Link className="font-semibold text-primary underline" href="/host">hosting page</Link>.
      To change verified details, contact the Mutuals team.</EmptyState>
  </MemberShell>;
  const proofs = await signedProofs(supabase, application?.proof_paths ?? []);
  return <MemberShell area={shell} active={active}>
    <SectionHeading title={application ? "Update your verification" : "Get verified to host"} description={organisation
      ? "Organisations verify with a confirmed work email (done at sign-up), an official social link, and proof of past events."
      : "Individual hosts verify the address where they’ll host. Links to past events help but are optional."} />
    <section className="max-w-3xl rounded-3xl border border-border bg-card p-6 sm:p-8">
      <HostApplicationForm organisation={organisation} initial={{
        name: application?.display_name ?? profile?.display_name ?? "", city: application?.city ?? profile?.current_city ?? "",
        about: application?.about ?? "", socialLink: application?.social_link ?? "", proofLinks: application?.proof_links ?? [],
        addressLine: application?.address_line ?? "", locality: application?.address_locality ?? "",
        postalCode: application?.postal_code ?? "", proofs,
      }} />
      <p className="mt-5 text-xs text-muted">Screenshots are stored privately and seen only by you and the Mutuals review team. Never upload ID documents, Aadhaar numbers or payment details.</p>
    </section>
  </MemberShell>;
}
