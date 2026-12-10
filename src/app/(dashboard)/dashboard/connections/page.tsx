import { MemberShell } from "@/components/layout/member-shell";
import { ConnectionsList } from "@/components/connections/connections-list";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { requireMember } from "@/lib/auth/account";

export const metadata = { title: "Connections" };

export default async function Connections() {
  const { supabase } = await requireMember("dashboard");
  const { data, error } = await supabase.rpc("my_connection_cards");
  if (error) throw new Error("Could not load connections.");
  return <MemberShell area="dashboard" active="connections">
    <SectionHeading title="Connections" description="The people you chose who also chose you." />
    <ConnectionsList items={data} />
  </MemberShell>;
}
