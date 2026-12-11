import { CalendarClock, CircleCheck, CalendarDays } from "lucide-react";
import Link from "next/link";
import { MemberAction } from "@/components/layout/member-action";
import { Button } from "@/components/ui/button";
import { joinWeeklyTable } from "@/lib/dashboard/actions";
import type { readWeeklyTable } from "@/lib/dashboard/data";
import { Countdown } from "./countdown";

const cycleDate = new Intl.DateTimeFormat("en-IN", {
  weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});
const statusText = {
  forming: "Your Table is forming",
  active: "Your Table is open",
  picking: "Your Table is on Day 5",
  completed: "Your Table has ended",
  cancelled: "Your Table was cancelled",
};

export function WeeklyTable({ weekly }: { weekly: Awaited<ReturnType<typeof readWeeklyTable>> }) {
  const { table, queued, cycle, waiting, unmatched } = weekly;
  return <section className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div className="max-w-md">
        <CalendarDays className="mb-4 size-6 text-honey" aria-hidden="true" />
        <h2 className="text-3xl tracking-tight text-primary-foreground">
          {table ? table.name : queued || waiting ? "You’re in the queue" : unmatched ? "No seat this cycle" : "Your next Table"}
        </h2>
        <p className="mt-2 leading-relaxed text-primary-foreground/85">
          {table ? statusText[table.phase] : queued || waiting
            ? "Your opt-in is saved. If six eligible people can form a group, your Table will appear here."
            : unmatched ? "We couldn’t find a group of six with enough shared context this week. You can opt in for the next cycle."
            : "Join the weekly queue to be considered for a free seat with people who share something with you."}
        </p>
      </div>
      <div className="rounded-2xl border border-primary-foreground/25 px-4 py-3">
        <p className="flex items-center gap-2 text-sm text-primary-foreground/85"><CalendarClock className="size-4 text-honey" aria-hidden="true" /> Next weekly cycle</p>
        <Countdown startsAt={cycle.starts_at} renderedAt={weekly.readAt} />
        <p className="mt-1 text-sm text-primary-foreground/85">{cycleDate.format(new Date(cycle.starts_at))} IST</p>
      </div>
    </div>
    <div className="mt-5 flex flex-wrap items-center gap-3">
      {table && <Button variant="ghost" className="bg-card text-primary" asChild><Link href={`/dashboard/table/${table.id}`}>Open Table</Link></Button>}
      {queued || table?.cycle_start === cycle.cycle_start
        ? <p className="inline-flex items-center gap-2 text-sm text-primary-foreground/90"><CircleCheck className="size-4 text-honey" aria-hidden="true" /> Signed up for the upcoming cycle</p>
        : !waiting && <div className="rounded-2xl bg-card p-1 text-primary">
          <MemberAction action={joinWeeklyTable} variant="ghost" label={table ? "Join the next weekly cycle" : "Join this week’s table"} />
        </div>}
      <Link href="/dashboard/table/passes" className="rounded-full border border-primary-foreground/40 px-4 py-2 text-sm font-semibold underline-offset-4 hover:underline">Extra Table Pass</Link>
    </div>
  </section>;
}
