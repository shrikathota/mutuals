import Link from "next/link";
import { PrivatePicks } from "@/components/connections/private-picks";
import { MemberShell } from "@/components/layout/member-shell";
import { requireMember } from "@/lib/auth/account";
import { readTable } from "@/lib/table/data";

export const metadata = { title: "Connection requests" };

export default async function PrivatePicksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireMember("dashboard");
  const { timing } = await readTable(supabase, id);
  const options = timing.phase === "picking" ? await supabase.rpc("my_pick_options", { target_table: id }) : null;
  if (options?.error) throw new Error("Could not load private choices.");
  return <MemberShell area="dashboard" active="table">
    <Link href={`/dashboard/table/${id}`} className="text-sm font-semibold text-primary underline underline-offset-4">Back to your Table</Link>
    <header className="my-5 rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
      <p className="font-semibold text-honey">Day 5 · Connection requests</p>
      <h1 className="mt-2 text-4xl text-primary-foreground sm:text-5xl">Some conversations deserve another chapter.</h1>
      <p className="mt-3 max-w-xl leading-relaxed text-primary-foreground/90">Send a request to anyone you would genuinely like to know better, up to five people, or choose nobody. If they accept, you’ll be notified and a private conversation opens. If they decline, nobody is told.</p>
    </header>
    {options?.data ? <PrivatePicks id={id} options={options.data} /> :
      <p className="rounded-2xl border border-border bg-card p-5 text-muted">Connection requests can only be sent during Day 5.</p>}
  </MemberShell>;
}
