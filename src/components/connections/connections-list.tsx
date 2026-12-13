import Link from "next/link";
import { HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ConnectionCard } from "@/types/database";
import { ConnectionControls } from "./connection-controls";
import { SharedOverlaps } from "./profile-summary";

export function ConnectionDate({ date }: { date: string }) {
  return <time dateTime={date}>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(date))}</time>;
}

function ConnectionGroup({ title, items, empty }: { title: string; items: ConnectionCard[]; empty: string }) {
  return <section className="space-y-3">
    <h2 className="text-2xl">{title}</h2>
    {items.length ? <ul className="grid gap-4 lg:grid-cols-2">
      {items.map((item) => <li key={item.id} className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div>
          <h3 className="wrap-break-word text-xl font-semibold text-primary">
            <Link className="hover:underline" href={`/dashboard/connections/${item.id}`}>{item.display_name}</Link>
          </h3>
          <p className="mt-1 text-sm text-muted">Connected <ConnectionDate date={item.connected_at} /></p>
        </div>
        <SharedOverlaps items={item.shared_overlaps} />
        <Button asChild><Link href={`/dashboard/connections/${item.id}/chat`}>Open private conversation</Link></Button>
        <ConnectionControls id={item.id} name={item.display_name} />
      </li>)}
    </ul> : <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted">{empty}</p>}
  </section>;
}

export function ConnectionsList({ items }: { items: ConnectionCard[] }) {
  return <div className="space-y-6">
    {items.length === 0 && <div className="rounded-2xl bg-secondary p-5 text-primary">
      <HeartHandshake className="mb-2 size-6" aria-hidden="true" />
      <p className="font-semibold">No connections yet.</p>
      <p className="mt-1 text-sm">On Day 5, send connection requests to up to five people from your Table. When someone accepts, or accepts yours, you’ll see each other here.</p>
    </div>}
    <ConnectionGroup title="New connections" items={items.filter((item) => !item.last_message_at)} empty="New connections you haven’t messaged yet will appear here." />
    <ConnectionGroup title="Active conversations" items={items.filter((item) => item.last_message_at)} empty="Conversations appear here after the first message." />
  </div>;
}
