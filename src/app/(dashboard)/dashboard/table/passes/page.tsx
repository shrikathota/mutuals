import Link from "next/link";
import { CommerceCheckout } from "@/components/experiences/commerce-checkout";
import { MemberAction } from "@/components/layout/member-action";
import { MemberShell } from "@/components/layout/member-shell";
import { EmptyState } from "@/components/ui/states";
import { requireMember } from "@/lib/auth/account";
import { queuePass } from "@/lib/commerce/actions";
import { cycleDate, extraPassPrice, money } from "@/lib/commerce/offers";

export const metadata = { title: "Extra Table Pass" };
const passStatus = { available: "Ready to opt in", queued: "Opted in for an extra Table", used: "Used on a Table", expired: "Cycle ended unused" };

export default async function Passes({ searchParams }: { searchParams: Promise<{ confirmed?: string }> }) {
  const { supabase } = await requireMember("dashboard");
  const [cycle, passes, query] = await Promise.all([
    supabase.rpc("next_table_cycle").single(), supabase.rpc("my_extra_table_passes"), searchParams,
  ]);
  if (cycle.error || passes.error) throw new Error("Could not load Extra Table Passes.");
  const upcoming = cycle.data.cycle_start;
  return <MemberShell area="dashboard" active="table">
    <div className="space-y-5">
      <Link href="/dashboard/table" className="text-sm font-semibold text-primary underline">Back to My Table</Link>
      <header className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-9">
        <h1 className="text-4xl text-primary-foreground">Extra Table Pass</h1>
        <p className="mt-3 max-w-xl leading-relaxed">Your weekly Table stays free. A simulated {money(extraPassPrice)} pass lets you opt in for one additional Table in that cycle. A seat still depends on a suitable group and availability.</p>
      </header>
      <section className="max-w-2xl space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-2xl">Cycle starting {cycleDate.format(new Date(upcoming))}</h2>
        {passes.data.some((pass) => pass.cycle_start === upcoming)
          ? <p className="text-sm text-muted">You already have a pass for this cycle. Manage your opt-in below.</p>
          : <CommerceCheckout offer={{ kind: "pass", cycle: upcoming, price: extraPassPrice }} />}
      </section>
      {passes.data.some((pass) => pass.id === query.confirmed) && <p role="status" className="rounded-xl bg-secondary p-4">Your simulated pass purchase is confirmed. Opt in when you’re ready.</p>}
      <section className="space-y-3"><h2 className="text-2xl">Purchase history</h2>
        {passes.data.length ? <ul className="grid gap-3 lg:grid-cols-2">
          {passes.data.map((pass) => <li className="space-y-2 rounded-2xl border border-border bg-card p-5" key={pass.id}>
            <h3 className="font-semibold">Cycle starting {cycleDate.format(new Date(pass.cycle_start))}</h3>
            <p className="text-sm text-muted">{pass.is_simulated_purchase ? `${money(pass.price_paise)} simulated purchase` : "Existing entitlement"} · {passStatus[pass.status]}</p>
            {pass.status === "available" && <MemberAction label="Opt in for an extra Table" action={queuePass.bind(null, pass.id)} />}
          </li>)}
        </ul> : <EmptyState title="No passes yet">Your weekly queue remains available for free.</EmptyState>}
      </section>
    </div>
  </MemberShell>;
}
