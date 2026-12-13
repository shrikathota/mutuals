import Link from "next/link";
import { notFound } from "next/navigation";
import { UsersRound } from "lucide-react";
import { MemberAction } from "@/components/layout/member-action";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/actions";
import { getVerifiedUser } from "@/lib/auth/account";
import { changeDemoTable } from "@/lib/demo/actions";
import { phaseTitles } from "@/components/tables/table-overview";

export const metadata = { title: "Evaluator demo" };
export const dynamic = "force-dynamic";

export default async function EvaluatorDemo() {
  if (process.env.MUTUALS_DEMO_MODE !== "true") notFound();
  const current = await getVerifiedUser();
  const scenarios = current ? await current.supabase.rpc("evaluator_scenarios") : null;
  const operator = scenarios?.data?.some((scenario) => scenario.is_operator);
  return <main id="content" className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:px-8 sm:py-12">
    <header className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-9">
      <p className="flex items-center gap-2 text-sm font-semibold text-honey"><UsersRound className="size-5" aria-hidden="true" /> Synthetic evaluator workspace</p>
      <h1 className="mt-2 text-4xl text-primary-foreground sm:text-5xl">Try a Table in five minutes</h1>
      <p className="mt-3 max-w-xl">Mutuals brings six people together around shared interests. Try a group conversation, send a connection request, and see a private conversation open when it’s accepted.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {current ? <form action={logout}><Button className="bg-card text-primary" type="submit" variant="ghost">Switch demo account</Button></form>
          : <Button asChild className="bg-card text-primary" variant="ghost"><Link href="/login">Sign in with a demo account</Link></Button>}
        {operator && <Button asChild className="bg-honey text-primary" variant="ghost"><Link href="/admin">Open admin dashboard</Link></Button>}
      </div>
    </header>
    <section className="rounded-3xl border border-border bg-card p-5 sm:p-7">
      <h2 className="text-2xl">Walkthrough</h2>
      <p className="mt-2 text-sm text-muted">Use separate browser profiles for the administrator and members. Get the passwords from the private evaluator credentials sheet.</p>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
        <li>Sign in as <strong>Demo Administrator</strong>. Move the Bengaluru Table to Day 5 below. Reset it first if a previous walkthrough has finished.</li>
        <li>As <strong>Demo User A</strong> (Ari), open the Bengaluru Table from My Table. Send Dev a connection request on Day 5. Connections stays empty until Dev answers.</li>
        <li>As <strong>Demo User B</strong> (Dev), open Connections and accept Ari’s request. Ari is notified. Open the conversation and send a private message. Check both browser profiles for live delivery.</li>
        <li>As <strong>Demo User C</strong> (Anu), explore the Chennai Table, read a daily activity, or book a fictional experience. All checkout is simulated.</li>
      </ol>
    </section>
    <section className="space-y-3">
      <h2 className="text-2xl">Synthetic scenarios</h2>
      {scenarios?.data?.length ? <ul className="grid gap-4 sm:grid-cols-2">
        {scenarios.data.map((scenario) => <li key={scenario.id} className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h3 className="text-xl capitalize">{scenario.market} · {scenario.name}</h3>
          <p className="text-sm text-muted">{phaseTitles[scenario.phase]}</p>
          {scenario.is_member && <Button asChild><Link href={`/dashboard/table/${scenario.id}`}>Open my demo Table</Link></Button>}
          {scenario.is_operator && <>
            {(scenario.phase === "forming" || scenario.phase === "active") && <MemberAction label="Move synthetic Table to Day 5"
              action={changeDemoTable.bind(null, scenario.id, "advance")} detail="Day 5 opened." />}
            <details className="text-sm">
              <summary className="cursor-pointer py-1 font-semibold text-primary">Reset this Table scenario</summary>
              <p className="my-2 text-muted">Rebuilds this synthetic Table and clears its messages, picks, connections and reports. It preserves other Tables, accounts, and bookings.</p>
              <MemberAction label="Confirm reset" action={changeDemoTable.bind(null, scenario.id, "reset")} />
            </details>
          </>}
        </li>)}
      </ul> : <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted">
        {current ? "Scenarios are unavailable. Check that the isolated demo workspace is seeded." : "Sign in to see the Bengaluru and Chennai Table scenarios."}
      </p>}
      <p className="text-sm text-muted">Two additional fictional accounts are waiting in the queue. The experience catalog includes synthetic listings and booking activity.</p>
    </section>
  </main>;
}
