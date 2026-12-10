import Link from "next/link";
import { PrivatePicks } from "@/components/connections/private-picks";
import { MemberShell } from "@/components/layout/member-shell";
import { requireMember } from "@/lib/auth/account";
import { readTable } from "@/lib/table/data";

export const metadata = { title: "Private picks" };

export default async function PrivatePicksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireMember("dashboard");
  const { timing } = await readTable(supabase, id);
  const options = timing.phase === "picking" ? await supabase.rpc("my_pick_options", { target_table: id }) : null;
  if (options?.error) throw new Error("Could not load private choices.");
  return <MemberShell area="dashboard" active="table">
    <Link href={`/dashboard/table/${id}`} className="text-sm font-semibold text-primary underline underline-offset-4">Back to your Table</Link>
    <header className="my-5 rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
      <p className="font-semibold text-honey">Day 5 · Private picks</p>
      <h1 className="mt-2 text-4xl text-primary-foreground sm:text-5xl">Some conversations deserve another chapter.</h1>
      <p className="mt-3 max-w-xl leading-relaxed text-primary-foreground/90">Choose anyone you would genuinely like to know better, or choose nobody. Your selections stay private unless you both choose each other and your connection preferences align.</p>
    </header>
    {options?.data ? <PrivatePicks id={id} options={options.data} /> :
      <p className="rounded-2xl border border-border bg-card p-5 text-muted">Private picks are only available during Day 5.</p>}
  </MemberShell>;
}
