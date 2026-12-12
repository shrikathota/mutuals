import Link from "next/link";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { MemberShell } from "@/components/layout/member-shell";
import { HostStatus, HostingUnavailable } from "@/components/hosting/host-status";
import { ExperienceTime, experienceCategory } from "@/components/experiences/experience-market";
import { EmptyState } from "@/components/ui/states";
import { requireHostAccount } from "@/lib/auth/account";
import { money } from "@/lib/commerce/offers";
import { eventFees, hostFeePercent } from "@/lib/hosting/fees";
import { readHostApplication, readHostedEvents } from "@/lib/hosting/data";

export const metadata = { title: "Hosting" };

export default async function HostHome({ searchParams }: { searchParams: Promise<{ submitted?: string }> }) {
  const { supabase, user, organisation } = await requireHostAccount();
  const [{ ready, application }, events, query] = await Promise.all([
    readHostApplication(supabase, user.id), readHostedEvents(supabase), searchParams,
  ]);
  const rows = events.map((event) => ({ event, fees: eventFees(event.price_paise, event.capacity, event.tickets_sold) }));
  const totals = rows.reduce((sum, { event, fees }) => ({
    sold: sum.sold + event.tickets_sold, gross: sum.gross + fees.grossPaise, fee: sum.fee + fees.feePaise, payout: sum.payout + fees.payoutPaise,
  }), { sold: 0, gross: 0, fee: 0, payout: 0 });
  return <MemberShell area={organisation ? "host" : "dashboard"} active="hosting">
    <SectionHeading title="Hosting" description={organisation
      ? "Run your club’s events on Mutuals. Members discover them in the feed and book places directly."
      : "Host a small event for the Mutuals community. Members book places from the Experiences feed."} />
    {query.submitted && <p role="status" className="mb-4 rounded-xl bg-secondary p-3 text-sm font-semibold text-primary">Thanks. Your verification request is with our team.</p>}
    {!ready ? <HostingUnavailable /> : <div className="space-y-5">
      <HostStatus application={application} organisation={organisation} />
      {events.length > 0 && <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Hosting totals">
        {([["Tickets sold", totals.sold.toLocaleString("en-IN")], ["Gross ticket revenue", money(totals.gross)],
          [`Mutuals fee (${hostFeePercent}%)`, money(totals.fee)], ["Your payout", money(totals.payout)]] as const).map(([label, value]) =>
          <div key={label} className="rounded-2xl border border-border bg-card p-4"><dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-2 text-2xl font-semibold text-primary">{value}</dd></div>)}
      </dl>}
      <section aria-labelledby="events-title" className="space-y-3">
        <h2 id="events-title" className="text-3xl">Your events</h2>
        {rows.length ? <ul className="space-y-3">
          {rows.map(({ event, fees }) => <li key={event.id} className="grid gap-3 rounded-2xl border border-border bg-card p-5 md:grid-cols-[1fr_auto]">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-muted">{experienceCategory(event.category)}{event.is_demo && " · Demo event"}</p>
              <h3 className="text-xl"><Link href={`/host/events/${event.id}`} className="underline-offset-4 hover:underline">{event.title}</Link></h3>
              <p className="text-sm text-muted"><ExperienceTime startsAt={event.starts_at} /> · {event.venue}, {event.city}</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm md:text-right">
              <dt className="text-muted">Sold</dt><dd className="font-semibold">{event.tickets_sold} / {event.capacity}</dd>
              <dt className="text-muted">Gross</dt><dd className="font-semibold">{money(fees.grossPaise)}</dd>
              <dt className="text-muted">Fee</dt><dd className="font-semibold">{money(fees.feePaise)}</dd>
              <dt className="text-muted">Payout</dt><dd className="font-semibold">{money(fees.payoutPaise)}</dd>
            </dl>
          </li>)}
        </ul> : <EmptyState title="No events yet">{application?.status === "approved"
          ? <>Create your first event. It appears in the member feed straight away. <Link className="font-semibold text-primary underline" href="/host/events/new">Create an event</Link></>
          : "Once your verification is approved, the events you create will appear here with their bookings and fees."}</EmptyState>}
      </section>
      <p className="text-sm text-muted">Mutuals keeps {hostFeePercent}% of ticket revenue from tickets actually sold. Unsold capacity costs nothing. All payments and payouts are simulated.</p>
    </div>}
  </MemberShell>;
}
