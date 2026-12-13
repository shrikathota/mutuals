import Link from "next/link";
import { notFound } from "next/navigation";
import { UsersRound } from "lucide-react";
import { DemoTableControls } from "@/components/admin/demo-table-controls";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/actions";
import { getVerifiedUser } from "@/lib/auth/account";
import { phaseTitles } from "@/components/tables/table-overview";

export const metadata = { title: "Evaluator demo" };
export const dynamic = "force-dynamic";

export default async function EvaluatorDemo() {
  if (process.env.MUTUALS_DEMO_MODE !== "true") notFound();
  const current = await getVerifiedUser();
  const scenarios = current ? await current.supabase.rpc("evaluator_scenarios") : null;
  const operator = scenarios?.data?.some((scenario) => scenario.is_operator);
  const hosts = operator && current ? await current.supabase.rpc("ai_lab_hosts") : null;
  return <main id="content" className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:px-8 sm:py-12">
    <header className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-9">
      <p className="flex items-center gap-2 text-sm font-semibold text-honey"><UsersRound className="size-5" aria-hidden="true" /> Synthetic evaluator workspace</p>
      <h1 className="mt-2 text-4xl text-primary-foreground sm:text-5xl">Try a Table in five minutes</h1>
      <p className="mt-3 max-w-xl">Follow the AI Table Host through five days of group chat, make several connections and find a place to meet. You can also chat privately with Tasha or host an event.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {current ? <form action={logout}><Button className="bg-card text-primary" type="submit" variant="ghost">Switch demo account</Button></form>
          : <Button asChild className="bg-card text-primary" variant="ghost"><Link href="/login">Sign in with a demo account</Link></Button>}
        {operator && <Button asChild className="bg-honey text-primary" variant="ghost"><Link href="/admin">Open admin dashboard</Link></Button>}
        {operator && <Button asChild variant="ghost" className="bg-card text-primary"><Link href="/admin/ai-lab">Test Gemini in AI Lab</Link></Button>}
      </div>
    </header>
    <section className="space-y-3">
      <h2 className="text-3xl">Try the AI Table Host</h2>
      <p>Open this page as <strong>Demo Administrator</strong>. In a separate browser profile, sign in as <strong>Ari</strong> (Demo User A) and open the Bengaluru group chat. Use the private evaluator credentials.</p>
      <p className="text-sm text-muted">Choose any day below, then refresh Ari’s chat. You can move backwards and forwards without losing messages, votes or connections. For a clean run, reset the scenario first.</p>
      {hosts?.error && <p role="alert">Day controls are unavailable. Check the AI Lab migration and refresh this page.</p>}
      {scenarios?.data?.length ? <ul className="grid gap-4 sm:grid-cols-2">
        {scenarios.data.map((scenario) => <li key={scenario.id} className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h3 className="text-xl capitalize">{scenario.market} · {scenario.name}</h3>
          <p className="text-sm text-muted">{phaseTitles[scenario.phase]}</p>
          {scenario.is_member && <div className="flex flex-wrap gap-2">
            <Button asChild><Link href={`/dashboard/table/${scenario.id}/chat`}>Open group chat</Link></Button>
            <Button variant="outline" asChild><Link href={`/dashboard/table/${scenario.id}`}>Open my demo Table</Link></Button>
            {scenario.phase === "picking" && <Button asChild><Link href={`/dashboard/table/${scenario.id}/picks`}>Send requests</Link></Button>}
          </div>}
          {scenario.is_operator && !hosts?.error && <DemoTableControls id={scenario.id} host={hosts?.data?.find((host) => host.table_id === scenario.id)} />}
        </li>)}
      </ul> : <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted">
        {current ? "Scenarios are unavailable. Check that the isolated demo workspace is seeded." : "Sign in to see the Bengaluru and Chennai Table scenarios."}
      </p>}
      <p className="text-sm text-muted">To test Gemini, have two members of the same Table enable both overlap settings in Settings. As administrator, choose Regenerate or reset → Regenerate welcome and activities. Check the plan label for Gemini or fallback.</p>
    </section>
    <section className="rounded-3xl border border-border bg-card p-5 sm:p-7">
      <h2 className="text-2xl">What to look for in group chat</h2>
      <ol className="mt-4 divide-y divide-border">
        {[
          "Read the Host’s welcome, then answer the icebreaker.",
          "Compare the new prompt with Day 1. Share something you have in common.",
          "Try the storytelling activity and check your participation history.",
          "Vote in the group poll. Open another member’s chat to watch the tally change.",
          "Read the reflection and send private requests to up to five people at your Table.",
        ].map((step, i) => <li key={step} className="flex gap-4 py-3"><strong className="shrink-0 text-primary">Day {i + 1}</strong>{step}</li>)}
      </ol>
    </section>
    <section className="space-y-3 rounded-3xl bg-secondary p-5 sm:p-7">
      <h2 className="text-2xl">Day 5 · Make more than one connection</h2>
      <ol className="list-decimal space-y-2 pl-5">
        <li>As Ari, select Dev and Ira before sending your requests. A pending request stays private and opens no meeting planner.</li>
        <li>As Dev (Demo User B), open <Link className="underline" href="/dashboard/connections">Connections</Link> and accept. Repeat as Ira (seat 3). Each acceptance or mutual request opens a separate chat if both members’ preferences allow it.</li>
        <li>As Ari, check your dashboard notifications or open a private chat and select <strong>View meeting suggestions</strong>. Choose a city to see available restaurants and experiences.</li>
        <li>With at least two options, choose <strong>Allow optional ranking</strong>, then <strong>Rank with Gemini</strong>. Check the source label to see whether Gemini ranked the options or you’re seeing local suggestions.</li>
      </ol>
    </section>
    <section className="grid gap-4 md:grid-cols-3" aria-label="More to try">
      {[
        ["Ask Tasha AI", "Opt in to a private AI chat. Try “Help me start a conversation about coffee.” Then ask for a funnier version.", "/dashboard/tasha", "Chat with Tasha"],
        ["Host an event", "Sign in as Asha or Weekend Wanderers Collective. From Hosting, create an event, set a date, ticket price and capacity, then publish it for members to find.", "/host", "Open Hosting"],
        ["Join an event", "Choose an experience in your city, review the details and book a seat. Check your booking confirmation. All checkout is simulated.", "/dashboard/experiences", "Browse experiences"],
      ].map(([title, copy, href, action]) => <article key={href} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-2xl">{title}</h2><p className="grow text-sm leading-relaxed text-muted">{copy}</p>
        <Link className="font-semibold text-primary underline underline-offset-4" href={href}>{action}</Link>
      </article>)}
    </section>
  </main>;
}
