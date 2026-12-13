import Link from "next/link";
import { Bell, MapPin, Megaphone, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markNotificationRead } from "@/lib/dashboard/actions";
import { dismissMeetingNotice } from "@/lib/ai/meeting-actions";
import type { ConnectionRow, Experience, NotificationRow } from "@/types/database";
import { MemberAction } from "./member-action";

export function SectionHeading({ title, description }: { title: string; description: string }) {
  return <header className="mb-7">
    <h1 className="text-4xl tracking-tight sm:text-5xl">{title}</h1>
    <p className="mt-3 max-w-2xl leading-relaxed text-muted">{description}</p>
  </header>;
}

export function Tags({ items }: { items: string[] }) {
  return <ul className="flex flex-wrap gap-2">
    {items.map((item) => <li key={item} className="rounded-full bg-secondary px-3 py-1 text-sm text-primary">{item}</li>)}
  </ul>;
}

function Panel({ title, href, linkLabel, children }: {
  title: string; href?: string; linkLabel?: string; children: React.ReactNode;
}) {
  return <section className="rounded-3xl border border-border bg-card p-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-2xl">{title}</h2>
      {href && <Link href={href} className="text-sm font-semibold text-primary underline underline-offset-4">{linkLabel}</Link>}
    </div>
    {children}
  </section>;
}

const localDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const eventDate = new Intl.DateTimeFormat("en-IN", {
  weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function ProfileOverlaps({ interests, roots }: { interests: string[]; roots: string[] }) {
  return <Panel title="Your shared-overlap profile" href="/dashboard/profile" linkLabel="View profile">
    <Sparkles className="mb-3 size-5 text-primary" aria-hidden="true" />
    <p className="mb-4 text-sm leading-relaxed text-muted">These are the parts of your profile that can give a Table a natural starting point.</p>
    <Tags items={[...new Set([...roots, ...interests])]} />
  </Panel>;
}

export function NotificationsPanel({ items }: { items: NotificationRow[] }) {
  return <Panel title="Notifications" href="/dashboard/settings" linkLabel="Manage alerts">
    {items.length ? <ul className="divide-y divide-border">
      {items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div>
          <p className={item.read_at ? "text-muted" : "font-semibold"}>{item.body}</p>
          <time dateTime={item.created_at} className="text-sm text-muted">{localDate.format(new Date(item.created_at))}</time>
        </div>
        {item.kind === "meeting_suggestions" && item.match_id ? <div className="flex flex-wrap items-center gap-1">
          <Link className="px-2 text-sm font-semibold underline" href={`/dashboard/connections/${item.match_id}/meeting`}>View suggestions</Link>
          {!item.read_at && <MemberAction action={markNotificationRead.bind(null, item.id)} label="Maybe later" variant="ghost" />}
          <MemberAction action={dismissMeetingNotice.bind(null, item.id)} label="Dismiss" variant="ghost" />
        </div> : !item.read_at && <MemberAction action={markNotificationRead.bind(null, item.id)} label="Mark as read" variant="ghost" />}
      </li>)}
    </ul> : <div className="text-sm leading-relaxed text-muted"><Bell className="mb-3 size-5 text-primary" aria-hidden="true" />You’re all caught up. Table updates, connection requests and new connections will appear here.</div>}
  </Panel>;
}

export function ExperiencesPanel({ items, preview = false }: { items: Experience[]; preview?: boolean }) {
  return <Panel title={preview ? "Upcoming experiences" : "Published experiences"} href={preview ? "/dashboard/experiences" : undefined} linkLabel="See experiences">
    {items.length ? <ul className="divide-y divide-border">
      {items.map((item) => <li key={item.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
        <div className="flex flex-wrap items-start justify-between gap-1">
          <h3 className="font-semibold text-primary"><Link className="hover:underline" href={`/dashboard/experiences/${item.id}`}>{item.title}</Link>{item.is_demo && <span className="ml-2 text-xs text-muted">Demo event</span>}</h3>
          <span className="text-sm font-semibold text-muted">{rupees.format(item.price_paise / 100)} · Simulated ticket price</span>
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted"><MapPin className="size-4 shrink-0" aria-hidden="true" />{item.venue}, {item.city}</p>
        <time dateTime={item.starts_at} className="text-sm font-semibold text-primary">{eventDate.format(new Date(item.starts_at))} IST</time>
        <p className="text-sm text-muted">Hosted by {item.host_name}</p>
        {!preview && <p className="text-sm leading-relaxed text-muted">{item.description}</p>}
      </li>)}
    </ul> : <p className="text-sm leading-relaxed text-muted">There are no published experiences coming up. Check back for small-group plans and local mixers.</p>}
  </Panel>;
}

export function HostPanel({ status }: { status: "none" | "pending" | "approved" | "rejected" }) {
  const copy = {
    none: ["Run a small event for people nearby. Verify the address where you’ll host, then publish it to the Mutuals feed.", "Host an event"],
    pending: ["Your host verification is with our team. We’ll notify you when it’s reviewed.", "View hosting"],
    rejected: ["Your host verification needs changes. See the note from our team and resubmit.", "Update verification"],
    approved: ["You’re a verified host. Publish an event and track bookings and fees.", "Host an event"],
  }[status];
  return <Panel title="Host an event">
    <Megaphone className="mb-3 size-5 text-primary" aria-hidden="true" />
    <p className="mb-4 text-sm leading-relaxed text-muted">{copy[0]}</p>
    <Button asChild variant={status === "approved" || status === "none" ? "default" : "outline"}>
      <Link href={status === "approved" ? "/host/events/new" : status === "none" ? "/host/apply" : "/host"}>{copy[1]}</Link>
    </Button>
  </Panel>;
}

export function ConnectionsPanel({ items, preview = false }: { items: ConnectionRow[]; preview?: boolean }) {
  return <Panel title={preview ? "Recent connections" : "Your mutual connections"} href={preview ? "/dashboard/connections" : undefined} linkLabel="See connections">
    {items.length ? <ul className="divide-y divide-border">
      {items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <Link className="font-semibold text-primary underline-offset-4 hover:underline" href={`/dashboard/connections/${item.id}`}>{item.display_name}</Link>
        <time dateTime={item.connected_at} className="text-sm text-muted">{localDate.format(new Date(item.connected_at))}</time>
      </li>)}
    </ul> : <div className="space-y-4">
      <p className="text-sm leading-relaxed text-muted">When you and another Table member choose each other, they’ll appear here.</p>
      {!preview && <Button variant="outline" asChild><Link href="/dashboard/table">See my Table</Link></Button>}
    </div>}
  </Panel>;
}
