import { MemberShell } from "@/components/layout/member-shell";
import { ExperiencesPanel, SectionHeading } from "@/components/layout/dashboard-panels";
import { requireMember } from "@/lib/auth/account";
import { readExperiences } from "@/lib/dashboard/data";

export const metadata = { title: "Experiences" };

export default async function Experiences() {
  const { supabase } = await requireMember("dashboard");
  const items = await readExperiences(supabase);
  return <MemberShell area="dashboard" active="experiences">
    <SectionHeading title="Experiences" description="Small-group plans and mixer details, all in one place." />
    <ExperiencesPanel items={items} />
  </MemberShell>;
}
