import { MemberShell } from "@/components/layout/member-shell";
import { EmptyState } from "@/components/ui/states";
import { checkAccess } from "@/lib/auth/account";

export default async function Admin() {
  await checkAccess("admin");
  return <MemberShell area="admin">
    <h1 className="mb-6 text-4xl">Administration</h1>
    <EmptyState title="No reports to review">Moderation and activity tools will appear here as those features open.</EmptyState>
  </MemberShell>;
}
