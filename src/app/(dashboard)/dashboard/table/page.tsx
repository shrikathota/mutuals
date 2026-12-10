import Link from "next/link";
import { MemberShell } from "@/components/layout/member-shell";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { WeeklyTable } from "@/components/tables/weekly-table";
import { phaseTitles } from "@/components/tables/table-overview";
import { requireMember } from "@/lib/auth/account";
import { readWeeklyTable } from "@/lib/dashboard/data";

export const metadata = { title: "My Table" };

export default async function Table() {
  const { user, supabase } = await requireMember("dashboard");
  const weekly = await readWeeklyTable(supabase, user.id);
  return <MemberShell area="dashboard" active="table">
    <SectionHeading title="My Table" description="See where you are in the weekly cycle and revisit your Tables." />
    <WeeklyTable weekly={weekly} />
    <section className="mt-5 rounded-3xl border border-border bg-card p-6">
      <h2 className="mb-3 text-2xl">Table history</h2>
      {weekly.history.length ? <ul className="divide-y divide-border">
        {weekly.history.map((table) => <li key={table.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            {table.left_at ? <p className="font-semibold">{table.name}</p> :
              <Link href={`/dashboard/table/${table.id}`} className="font-semibold text-primary underline underline-offset-4">{table.name}</Link>}
            <p className="mt-1 text-sm text-muted">{table.left_at ? "Left Table" : phaseTitles[table.phase]}</p>
          </div>
          <time className="text-sm text-muted" dateTime={table.opens_at}>{new Intl.DateTimeFormat("en-IN", {
            dateStyle: "medium", timeZone: "Asia/Kolkata",
          }).format(new Date(table.opens_at))}</time>
        </li>)}
      </ul> : <p className="text-sm text-muted">Your Tables will appear here once you have a seat.</p>}
    </section>
  </MemberShell>;
}
