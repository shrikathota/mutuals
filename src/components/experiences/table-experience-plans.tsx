import Link from "next/link";
import type { MemberClient } from "@/lib/profile/data";

export async function TableExperiencePlans({ client, id, chat = false }: { client: MemberClient; id: string; chat?: boolean }) {
  const { data, error } = await client.rpc("my_table_experience_invites", { target_table: id });
  if (error) throw new Error("Could not load Table experience invitations.");
  return <section id="experience-plans" className="space-y-3 rounded-3xl border border-border bg-card p-5">
    <h2 className="text-2xl">Experience invitations</h2>
    {data.length ? <ul className="divide-y divide-border">
      {data.map((item) => <li key={item.id} className="py-2">
        <Link href={`/dashboard/experiences/${item.experience_id}`} className="font-semibold text-primary underline underline-offset-4">{item.title}</Link>
        <p className="text-sm text-muted">Shared by {item.author}{item.is_demo && " · Demo event"}</p>
      </li>)}
    </ul> : <p className="text-sm text-muted">Experiences shared with your Table appear here. Each member can choose whether to book.</p>}
    <div className="flex flex-wrap gap-4">
      <Link href="/dashboard/experiences" className="text-sm font-semibold text-primary underline underline-offset-4">Browse experiences</Link>
      {!chat && data.length > 0 && <Link href={`/dashboard/table/${id}/chat`} className="text-sm font-semibold text-primary underline underline-offset-4">Discuss in group chat</Link>}
    </div>
  </section>;
}
