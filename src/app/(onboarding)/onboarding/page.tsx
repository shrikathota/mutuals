import { MemberShell } from "@/components/layout/member-shell";
import { EmptyState } from "@/components/ui/states";
import { checkAccess } from "@/lib/auth/account";

export default async function Onboarding() {
  await checkAccess("onboarding");
  return <MemberShell area="onboarding">
    <h1 className="mb-6 text-4xl">Your profile</h1>
    <EmptyState title="Profile setup is coming soon">
      Your email is verified. You’ll be able to complete your profile and confirm your eligibility when onboarding opens.
    </EmptyState>
  </MemberShell>;
}
