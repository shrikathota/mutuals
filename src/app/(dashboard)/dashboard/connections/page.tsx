import { MemberShell } from "@/components/layout/member-shell";
import { ConnectionRequests } from "@/components/connections/connection-requests";
import { ConnectionsList } from "@/components/connections/connections-list";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { requireMember } from "@/lib/auth/account";

export const metadata = { title: "Connections" };

export default async function Connections() {
  const { supabase } = await requireMember("dashboard");
  const [cards, requests] = await Promise.all([supabase.rpc("my_connection_cards"), supabase.rpc("my_connection_requests")]);
  if (cards.error || requests.error) throw new Error("Could not load connections.");
  return <MemberShell area="dashboard" active="connections">
    <SectionHeading title="Connections" description="Requests from your Tables, and the people you’ve connected with." />
    <div className="space-y-8">
      <ConnectionRequests items={requests.data} />
      <ConnectionsList items={cards.data} />
    </div>
  </MemberShell>;
}
