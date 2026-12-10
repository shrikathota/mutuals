import { MemberShell } from "@/components/layout/member-shell";
import { EmptyState } from "@/components/ui/states";
import { checkAccess } from "@/lib/auth/account";

export default async function Dashboard() {
  await checkAccess("dashboard");
  return <MemberShell area="dashboard">
    <h1 className="mb-6 text-4xl">Your Table</h1>
    <EmptyState title="No upcoming Table">Weekly Tables will appear here when matching opens.</EmptyState>
  </MemberShell>;
}
