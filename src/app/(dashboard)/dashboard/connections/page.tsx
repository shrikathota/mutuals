import { MemberShell } from "@/components/layout/member-shell";
import { ConnectionRequests } from "@/components/connections/connection-requests";
import { ConnectionsList } from "@/components/connections/connections-list";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { requireMember } from "@/lib/auth/account";
import { isMissingConnectionRequests } from "@/lib/connections/schema";

export const metadata = { title: "Connections" };

export default async function Connections() {
  const { supabase } = await requireMember("dashboard");
  const [cards, requests] = await Promise.all([supabase.rpc("my_connection_cards"), supabase.rpc("my_connection_requests")]);
  const requestsReady = !isMissingConnectionRequests(requests.error);
  if (cards.error || (requests.error && requestsReady)) throw new Error("Could not load connections.");
  return <MemberShell area="dashboard" active="connections">
    <SectionHeading title="Connections" description="Requests from your Tables, and the people you’ve connected with." />
    <div className="space-y-8">
      <ConnectionRequests items={requests.data ?? []} ready={requestsReady} />
      <ConnectionsList items={cards.data} />
    </div>
  </MemberShell>;
}
