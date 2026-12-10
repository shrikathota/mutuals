import { MemberShell } from "@/components/layout/member-shell";
import { ConnectionsPanel, SectionHeading } from "@/components/layout/dashboard-panels";
import { requireMember } from "@/lib/auth/account";
import { readConnections } from "@/lib/dashboard/data";

export const metadata = { title: "Connections" };

export default async function Connections() {
  const { supabase } = await requireMember("dashboard");
  const items = await readConnections(supabase);
  return <MemberShell area="dashboard" active="connections">
    <SectionHeading title="Connections" description="The people you chose who also chose you." />
    <ConnectionsPanel items={items} />
  </MemberShell>;
}
