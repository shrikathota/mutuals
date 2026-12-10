import { MemberShell } from "@/components/layout/member-shell";
import { ProfileEditor } from "@/components/onboarding/profile-editor";
import { requireMember } from "@/lib/auth/account";
import { readOnboarding } from "@/lib/profile/data";

export default async function Onboarding() {
  const { user, supabase } = await requireMember("onboarding");
  const { values, photoUrl, step, revision } = await readOnboarding(supabase, user.id);
  return <MemberShell area="onboarding">
    <h1 className="text-4xl tracking-tight sm:text-5xl">Make yourself at home</h1>
    <p className="mb-8 mt-3 max-w-xl text-muted">Tell us a little about the circles you move in so we can find people with something in common.</p>
    <ProfileEditor initial={values} initialPhoto={photoUrl} mode={{ type: "onboarding", step, revision }} />
  </MemberShell>;
}
