import Link from "next/link";
import { ArrowUpRight, BookOpen, Coffee, MessageCircle, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MemberAction } from "@/components/layout/member-action";
import { tableTimeline } from "@/lib/table/lifecycle";
import { advanceDemoTable } from "@/lib/table/actions";
import type { readTableOverview } from "@/lib/table/data";
import { Countdown } from "./countdown";
import { LeaveTable, ReportMember } from "./table-controls";

export const phaseTitles = {
  forming: "Forming",
  active: "In conversation",
  picking: "Private picking",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function TableOverview({ overview }: { overview: Awaited<ReturnType<typeof readTableOverview>> }) {
  const { table, timing, seats, overlaps, now, prompt, canAdvanceDemo } = overview;
  const open = timing.phase === "active" || timing.phase === "picking";
  const activity = timing.day ? tableTimeline[timing.day - 1] : null;
  return <div className="space-y-5">
    <Link href="/dashboard/table" className="inline-block text-sm font-semibold text-primary underline underline-offset-4">Back to My Table</Link>
    <section className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-honey"><UsersRound className="size-4" aria-hidden="true" />
            {timing.day ? `Day ${timing.day} of 5 · ` : ""}{phaseTitles[timing.phase]}{table.is_demo ? " · Synthetic demo" : ""}
          </p>
          <h1 className="text-4xl tracking-tight text-primary-foreground sm:text-5xl">{table.name}</h1>
          <p className="mt-3 max-w-xl leading-relaxed text-primary-foreground/85">Six seats, five days, and a few good reasons to start talking.</p>
        </div>
        {timing.target && <div className="rounded-2xl border border-primary-foreground/25 px-4 py-3">
          <p className="text-sm text-primary-foreground/85">{timing.phase === "forming" ? "Opens in" : "Time left at the Table"}</p>
          <Countdown startsAt={timing.target} renderedAt={now} />
        </div>}
      </div>
      {timing.phase !== "cancelled" && <Button className="mt-5 bg-card text-primary" asChild variant="ghost">
        <Link href={`/dashboard/table/${table.id}/chat`}><MessageCircle aria-hidden="true" /> {open ? "Open group chat" : "View group chat"} <ArrowUpRight aria-hidden="true" /></Link>
      </Button>}
    </section>

    <section aria-labelledby="table-seats" className="rounded-3xl border border-border bg-card p-6">
      <h2 id="table-seats" className="mb-4 text-3xl">Around the Table</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => index + 1).map((number) => {
          const seat = seats.find((item) => item.seat === number);
          return <li key={number} className="rounded-2xl border border-border bg-background p-4">
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary font-serif text-lg text-primary">
                {seat?.display_name.trim().slice(0, 1).toUpperCase() ?? "–"}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted">Seat {number}{seat?.is_self ? " · You" : ""}</p>
                <h3 className="wrap-break-word font-semibold text-primary">{seat?.display_name ?? "Seat unavailable"}</h3>
                {seat?.pronouns && <p className="wrap-break-word text-sm text-muted">{seat.pronouns}</p>}
                {seat?.hometown && <p className="wrap-break-word text-sm text-muted">{seat.hometown}</p>}
              </div>
            </div>
            {seat && !seat.is_self && timing.phase !== "cancelled" && <ReportMember tableId={table.id} seat={seat.seat} name={seat.display_name} />}
          </li>;
        })}
      </ul>
    </section>

    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-3xl border border-border bg-card p-6">
        <Coffee className="mb-3 size-6 text-primary" aria-hidden="true" />
        <h2 className="text-2xl">Why you are here</h2>
        <p className="my-3 text-sm leading-relaxed text-muted">Mutuals looks for enough shared social context for everyone to have a starting point.</p>
        {overlaps.length ? <ul className="space-y-3" aria-label="Shared activities and languages">
          {overlaps.map((item) => <li key={`${item.kind}:${item.label}`}>
            <div className="flex flex-wrap justify-between gap-1 text-sm">
              <span className="font-semibold text-primary">{item.label}</span>
              <span className="text-muted">{item.member_count} of 6 opted in</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
              <div className="h-full rounded-full bg-[#59775f]" style={{ width: `${item.member_count / 6 * 100}%` }} />
            </div>
          </li>)}
        </ul> : <p className="text-sm text-muted">An activity or language appears here when at least two members choose to share it.</p>}
        <Link href="/dashboard/settings" className="mt-4 inline-block text-sm font-semibold text-primary underline underline-offset-4">Manage overlap sharing</Link>
      </section>
      <section className="rounded-3xl border border-border bg-card p-6">
        <BookOpen className="mb-3 size-6 text-primary" aria-hidden="true" />
        <h2 className="text-2xl">Group activity</h2>
        <p className="my-3 leading-relaxed text-muted">{prompt ?? activity?.prompt ?? (timing.phase === "forming"
          ? "Your first conversation starter arrives when the Table opens."
          : "The five-day journey has ended. You can revisit your group conversation.")}</p>
        {timing.phase === "picking" && <p className="rounded-xl bg-secondary p-3 text-sm text-primary">Day 5 is the private picking phase. Individual selections and chat unlocks arrive in the next phase.</p>}
        {open && <Link href={`/dashboard/table/${table.id}/chat`} className="mt-4 inline-block text-sm font-semibold text-primary underline underline-offset-4">Respond in group chat</Link>}
      </section>
    </div>

    <section className="rounded-3xl border border-border bg-card p-6">
      <h2 className="mb-4 text-2xl">Five-day timeline</h2>
      <ol aria-label="Table journey" className="grid gap-2 sm:grid-cols-5">
        {tableTimeline.map(({ title }, index) => {
          const day = index + 1;
          const current = day === timing.day;
          return <li key={title} aria-current={current ? "step" : undefined}
            className={current ? "rounded-xl bg-primary p-3 text-primary-foreground" : "rounded-xl bg-secondary p-3 text-primary"}>
            <p className="text-xs font-semibold">{timing.phase === "completed" || (timing.day && day < timing.day) ? "Done · " : ""}Day {day}</p>
            <p className="mt-1 text-sm">{title}</p>
          </li>;
        })}
      </ol>
    </section>
    {canAdvanceDemo && (timing.phase === "forming" || timing.phase === "active") && <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="mb-2 text-lg">Evaluator controls</h2>
      <MemberAction action={advanceDemoTable.bind(null, table.id)} label="Move synthetic Table to Day 5" />
    </section>}
    {(open || timing.phase === "forming") && <LeaveTable id={table.id} />}
  </div>;
}
