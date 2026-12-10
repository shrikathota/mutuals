import { MemberShell } from "@/components/layout/member-shell";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { ProfileEditor } from "@/components/onboarding/profile-editor";
import { requireMember } from "@/lib/auth/account";
import { readProfile } from "@/lib/profile/data";

export const metadata = { title: "Edit profile" };

export default async function EditProfile() {
  const { supabase, user } = await requireMember("dashboard");
  const { values, photoUrl, version } = await readProfile(supabase, user.id);
  return <MemberShell area="dashboard" active="profile">
    <SectionHeading title="Edit profile" description="Update your profile, weekend interests and connection preferences." />
    <ProfileEditor initial={values} initialPhoto={photoUrl} mode={{ type: "edit", version }} />
  </MemberShell>;
}
