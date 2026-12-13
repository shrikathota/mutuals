import Link from "next/link";
import { MemberShell } from "@/components/layout/member-shell";
import { TableExperiencePlans } from "@/components/experiences/table-experience-plans";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { TableInteractions } from "@/components/tables/table-interactions";
import { Countdown } from "@/components/tables/countdown";
import { requireMember } from "@/lib/auth/account";
import { readTableOverview } from "@/lib/table/data";
import { readFeed } from "@/lib/table/feed";

export const metadata = { title: "Table group chat" };

export default async function Chat({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireMember("dashboard");
  const { id } = await params;
  const { table, timing, seats, activity, host, nextBoundary, now } = await readTableOverview(supabase, id);
  const feed = await readFeed(supabase, id);
  return <MemberShell area="dashboard" active="table">
    <Link className="mb-4 inline-block text-sm font-semibold text-primary underline underline-offset-4" href={`/dashboard/table/${table.id}`}>Back to Table</Link>
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <SectionHeading title="Group chat" description={table.name} />
      {timing.target && <div className="rounded-2xl border border-border bg-card px-4 py-2">
        <p className="text-sm text-muted">{timing.day ? `Day ${timing.day} of 5 · Time left` : "Opens in"}</p>
        <Countdown startsAt={timing.target} renderedAt={now} />
      </div>}
    </div>
    <ul aria-label="Table members" className="mb-5 flex flex-wrap gap-2">
      {seats.map((seat) => <li key={seat.seat} className="rounded-full border border-border bg-card px-3 py-1 text-sm text-primary">{seat.is_self ? "You" : seat.display_name}</li>)}
    </ul>
    {timing.phase === "picking" && <Link href={`/dashboard/table/${table.id}/picks`}
      className="mb-4 inline-block rounded-full bg-secondary px-4 py-2 text-sm font-semibold text-primary hover:underline">Send connection requests</Link>}
    <TableInteractions key={`${activity.day ?? timing.phase}:${seats.map(({ seat }) => seat).join(",")}`} id={table.id} initial={activity} host={host}
      initialFeed={feed} open={timing.phase === "active" || timing.phase === "picking"} nextBoundary={nextBoundary} />
    <div className="mt-5"><TableExperiencePlans client={supabase} id={id} chat /></div>
    <Link className="mt-5 inline-block text-sm font-semibold text-primary underline underline-offset-4" href={`/dashboard/table/${table.id}#table-seats`}>Member and safety controls</Link>
    <Link className="ml-4 inline-block text-sm font-semibold text-primary underline underline-offset-4" href="/dashboard/tasha">Ask Tasha for a conversation starter</Link>
  </MemberShell>;
}
