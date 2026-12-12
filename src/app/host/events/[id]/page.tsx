import Link from "next/link";
import { CalendarDays, MapPin, UsersRound } from "lucide-react";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { MemberShell } from "@/components/layout/member-shell";
import { ExperienceTime, experienceCategory } from "@/components/experiences/experience-market";
import { FeeBreakdown } from "@/components/hosting/fee-breakdown";
import { requireHostAccount } from "@/lib/auth/account";
import { eventDate, money } from "@/lib/commerce/offers";
import { readHostedEvent } from "@/lib/hosting/data";

export const metadata = { title: "Event bookings" };

export default async function HostedEventPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { supabase, organisation } = await requireHostAccount();
  const { event, attendees } = await readHostedEvent(supabase, id);
  const confirmed = attendees.filter((item) => item.status === "simulated_confirmed");
  return <MemberShell area={organisation ? "host" : "dashboard"} active="hosting">
    <Link href="/host" className="text-sm font-semibold text-primary underline">Back to hosting</Link>
    {query.created && <p role="status" className="mt-4 rounded-xl bg-secondary p-3 text-sm font-semibold text-primary">Your event is live in the Mutuals feed.</p>}
    <div className="mt-5"><SectionHeading title={event.title} description={`${experienceCategory(event.category)}${event.is_demo ? " · Demo event" : ""}`} /></div>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-2xl">Details</h2>
        <p className="flex items-start gap-2"><CalendarDays className="size-5 shrink-0 text-primary" aria-hidden="true" /><ExperienceTime startsAt={event.starts_at} /></p>
        <p className="flex items-start gap-2"><MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />{event.venue}, {event.address ?? event.city}</p>
        <p className="flex items-start gap-2"><UsersRound className="size-5 shrink-0 text-primary" aria-hidden="true" />{event.capacity} tickets at {money(event.price_paise)}</p>
        {!organisation && <Link href={`/dashboard/experiences/${event.id}`} className="text-sm font-semibold text-primary underline underline-offset-4">See the member event page</Link>}
      </section>
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-2xl">Revenue</h2>
        <FeeBreakdown pricePaise={event.price_paise} capacity={event.capacity} ticketsSold={event.tickets_sold} />
      </section>
    </div>
    <section aria-labelledby="bookings-title" className="mt-5 space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 id="bookings-title" className="text-2xl">Bookings ({confirmed.length})</h2>
      {attendees.length ? <ul className="divide-y divide-border">
        {attendees.map((item) => <li key={item.booking_id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
          <span className="font-semibold text-primary">{item.first_name}</span>
          <span className="text-muted">{item.status === "cancelled" ? "Cancelled" : item.confirmed_at
            ? `Booked ${eventDate.format(new Date(item.confirmed_at))} IST` : "Booked"}</span>
        </li>)}
      </ul> : <p className="text-sm text-muted">No bookings yet. Members see your event in the Experiences feed.</p>}
      <p className="text-xs text-muted">Hosts see attendees’ first names only.</p>
    </section>
  </MemberShell>;
}
