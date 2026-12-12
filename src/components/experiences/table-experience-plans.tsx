import Link from "next/link";
import { InviteResponse } from "@/components/experiences/invite-response";
import type { MemberClient } from "@/lib/profile/data";
import type { ExperienceInvite } from "@/types/database";

function Invite({ item, respond }: { item: ExperienceInvite; respond: boolean }) {
  return <li className="flex flex-wrap items-center justify-between gap-3 py-3">
    <div>
      <Link href={`/dashboard/experiences/${item.experience_id}`} className="font-semibold text-primary underline underline-offset-4">{item.title}</Link>
      <p className="text-sm text-muted">{item.is_mine ? "Shared by you" : `Shared by ${item.author}`}{item.is_demo && " · Demo event"}</p>
    </div>
    {respond && <InviteResponse invite={item.id} experience={item.experience_id} />}
    {item.accepted && (item.paid
      ? <span className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-primary">Accepted</span>
      : <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full bg-honey/50 px-3 py-1 text-sm font-semibold text-primary">In progress</span>
        <Link href={`/dashboard/experiences/${item.experience_id}/checkout`} className="text-sm font-semibold text-primary underline underline-offset-4">Finish demo payment</Link>
      </div>)}
  </li>;
}

export async function TableExperiencePlans({ client, id, chat = false, market = false, tableName }: {
  client: MemberClient; id: string; chat?: boolean; market?: boolean; tableName?: string;
}) {
  const { data, error } = await client.rpc("my_table_experience_invites", { target_table: id });
  if (error) throw new Error("Could not load Table experience invitations.");
  const open = data.filter((item) => !item.accepted);
  const accepted = data.filter((item) => item.accepted).sort((a, b) => Number(a.paid) - Number(b.paid));
  return <section id="experience-plans" className="space-y-3 rounded-3xl border border-border bg-card p-5">
    <div>
      <h2 className="text-2xl">Experience invitations</h2>
      {tableName && <p className="text-sm text-muted">From {tableName}</p>}
    </div>
    {open.length ? <ul className="divide-y divide-border">
      {open.map((item) => <Invite key={item.id} item={item} respond={!item.is_mine} />)}
    </ul> : <p className="text-sm text-muted">Experiences shared with your Table appear here. Accept the ones you’d like to go to.</p>}
    {accepted.length > 0 && <div>
      <h3 className="text-lg">Your plans</h3>
      <ul className="divide-y divide-border">{accepted.map((item) => <Invite key={item.id} item={item} respond={false} />)}</ul>
    </div>}
    <div className="flex flex-wrap gap-4">
      {!market && <Link href="/dashboard/experiences" className="text-sm font-semibold text-primary underline underline-offset-4">Browse experiences</Link>}
      {!chat && data.length > 0 && <Link href={`/dashboard/table/${id}/chat`} className="text-sm font-semibold text-primary underline underline-offset-4">Discuss in group chat</Link>}
    </div>
  </section>;
}
