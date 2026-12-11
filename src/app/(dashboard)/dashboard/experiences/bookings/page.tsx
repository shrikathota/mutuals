import Link from "next/link";
import { ExperienceTime } from "@/components/experiences/experience-market";
import { MemberAction } from "@/components/layout/member-action";
import { MemberShell } from "@/components/layout/member-shell";
import { EmptyState } from "@/components/ui/states";
import { requireMember } from "@/lib/auth/account";
import { readBookings } from "@/lib/commerce/data";
import { cancelBooking } from "@/lib/commerce/actions";
import { money } from "@/lib/commerce/offers";

export const metadata = { title: "Booking history" };
const labels = { simulated_confirmed: "Simulated confirmation", pending: "Pending", cancelled: "Cancelled" };

export default async function BookingHistory({ searchParams }: { searchParams: Promise<{ confirmed?: string }> }) {
  const { supabase } = await requireMember("dashboard");
  const [bookings, query] = await Promise.all([readBookings(supabase), searchParams]);
  const confirmed = bookings.find((booking) => booking.id === query.confirmed && booking.status === "simulated_confirmed");
  return <MemberShell area="dashboard" active="experiences">
    <div className="space-y-4">
      <Link href="/dashboard/experiences" className="text-sm font-semibold text-primary underline">Browse experiences</Link>
      <h1 className="text-4xl">Booking history</h1>
      {confirmed && <p role="status" className="rounded-2xl bg-secondary p-4 text-primary">Your simulated ticket for {confirmed.title} is confirmed. Reference <strong className="break-all">{confirmed.id}</strong>.</p>}
      {bookings.length ? <ul className="grid gap-3 lg:grid-cols-2">
        {bookings.map((booking) => <li key={booking.id} className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-semibold text-primary">{labels[booking.status]}{booking.is_demo && " · Demo event"}</p>
          <h2 className="text-2xl">{booking.title}</h2>
          <p className="text-sm text-muted">{booking.venue}, {booking.city} · <ExperienceTime startsAt={booking.starts_at} /></p>
          <p className="text-sm font-semibold">{money(booking.price_paise)} simulated ticket price</p>
          <p className="break-all text-xs text-muted">Reference {booking.id}</p>
          {booking.can_cancel && <details>
            <summary className="cursor-pointer text-sm font-semibold text-primary">Cancel booking</summary>
            <p className="my-2 text-sm text-muted">This releases your place. A cancelled reservation can’t be reopened.</p>
            <MemberAction label="Confirm cancellation" action={cancelBooking.bind(null, booking.id)} />
          </details>}
        </li>)}
      </ul> : <EmptyState title="Your bookings will appear here">Browse experiences to find a plan you like.</EmptyState>}
    </div>
  </MemberShell>;
}
