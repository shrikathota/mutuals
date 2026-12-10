import { MemberShell } from "@/components/layout/member-shell";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { WeeklyTable } from "@/components/tables/weekly-table";
import { requireMember } from "@/lib/auth/account";
import { readWeeklyTable } from "@/lib/dashboard/data";

export const metadata = { title: "My Table" };

export default async function Table() {
  const { user, supabase } = await requireMember("dashboard");
  const weekly = await readWeeklyTable(supabase, user.id);
  const people = weekly.table
    ? await supabase.rpc("my_table_people", { target_table: weekly.table.id })
    : null;
  if (people?.error) throw new Error("Could not load Table members.");
  return <MemberShell area="dashboard" active="table">
    <SectionHeading title="My Table" description="See your weekly queue status and who’s at your Table." />
    <WeeklyTable weekly={weekly} />
    {people?.data?.length ? <section className="mt-5 rounded-3xl border border-border bg-card p-6">
      <h2 className="mb-4 text-2xl">People at your Table</h2>
      <ul className="divide-y divide-border">
        {people.data.map((person) => <li className="py-3" key={person.seat}>
          <p className="font-semibold">{person.display_name}{person.pronouns && <span className="ml-2 font-normal text-muted">({person.pronouns})</span>}</p>
          {person.hometown && <p className="text-sm text-muted">{person.hometown}</p>}
        </li>)}
      </ul>
    </section> : null}
  </MemberShell>;
}
