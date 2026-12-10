import Link from "next/link";
import { MemberShell } from "@/components/layout/member-shell";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { TableChat } from "@/components/chat/table-chat";
import { requireMember } from "@/lib/auth/account";
import { readTable } from "@/lib/table/data";

export const metadata = { title: "Table group chat" };

export default async function Chat({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireMember("dashboard");
  const { id } = await params;
  const { table, timing } = await readTable(supabase, id);
  const [messages, access] = await Promise.all([
    supabase.rpc("my_table_chat", { target_table: table.id }),
    supabase.rpc("can_send_table_chat", { target_table: table.id }),
  ]);
  if (messages.error || access.error) throw new Error("Could not read group chat.");
  return <MemberShell area="dashboard" active="table">
    <Link className="mb-4 inline-block text-sm font-semibold text-primary underline underline-offset-4" href={`/dashboard/table/${table.id}`}>Back to Table</Link>
    <SectionHeading title="Group chat" description={table.name} />
    <TableChat id={table.id} messages={[...messages.data].reverse()} canPost={access.data}
      open={timing.phase === "active" || timing.phase === "picking"} />
  </MemberShell>;
}
