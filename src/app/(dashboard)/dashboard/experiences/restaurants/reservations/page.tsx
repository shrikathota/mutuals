import Link from "next/link";
import { BillPayment } from "@/components/dining/bill-payment";
import { kindLabel } from "@/components/dining/restaurant-grid";
import { ExperienceTime } from "@/components/experiences/experience-market";
import { MemberAction } from "@/components/layout/member-action";
import { MemberShell } from "@/components/layout/member-shell";
import { EmptyState } from "@/components/ui/states";
import { requireMember } from "@/lib/auth/account";
import { money } from "@/lib/commerce/offers";
import { cancelReservation } from "@/lib/dining/actions";
import { readReservations } from "@/lib/dining/data";
import { diningDiscountPercent } from "@/lib/dining/rates";

export const metadata = { title: "My reservations" };
const labels = { confirmed: "Reserved", paid: "Bill paid · simulated", cancelled: "Cancelled" };

export default async function Reservations({ searchParams }: { searchParams: Promise<{ reserved?: string }> }) {
  const { supabase } = await requireMember("dashboard");
  const [reservations, query] = await Promise.all([readReservations(supabase), searchParams]);
  const reserved = reservations.find((item) => item.id === query.reserved && item.status === "confirmed");
  return <MemberShell area="dashboard" active="experiences">
    <div className="space-y-4">
      <Link href="/dashboard/experiences/restaurants" className="text-sm font-semibold text-primary underline">Browse restaurants</Link>
      <h1 className="text-4xl">My reservations</h1>
      <p className="max-w-2xl text-muted">Pay your bill here when you dine to get {diningDiscountPercent}% off. Payments are simulated.</p>
      {reserved && <p role="status" className="rounded-2xl bg-secondary p-4 text-primary">Your table at {reserved.name} is reserved for {reserved.party_size}. Reference <strong className="break-all">{reserved.id}</strong>.</p>}
      {reservations.length ? <ul className="grid gap-3 lg:grid-cols-2">
        {reservations.map((item) => <li key={item.id} className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-semibold text-primary">{labels[item.status]} · {kindLabel(item.kind)}{item.is_demo && " · Demo venue"}</p>
          <h2 className="text-2xl"><Link className="underline-offset-4 hover:underline" href={`/dashboard/experiences/restaurants/${item.restaurant_id}`}>{item.name}</Link></h2>
          <p className="text-sm text-muted">{item.area}, {item.city} · <ExperienceTime startsAt={item.reserved_for} /> · {item.party_size} {item.party_size === 1 ? "guest" : "guests"}</p>
          {item.note && <p className="text-sm text-muted">Note: {item.note}</p>}
          {item.status === "paid" && item.bill_paise !== null && <dl className="space-y-1 border-t border-border pt-3 text-sm text-primary">
            <div className="flex justify-between gap-3"><dt>Bill</dt><dd>{money(item.bill_paise)}</dd></div>
            <div className="flex justify-between gap-3"><dt>Mutuals discount</dt><dd>− {money(item.discount_paise ?? 0)}</dd></div>
            <div className="flex justify-between gap-3 font-semibold"><dt>Paid (simulated)</dt><dd>{money(item.paid_paise ?? 0)}</dd></div>
          </dl>}
          {item.can_pay && <details className="border-t border-border pt-3">
            <summary className="cursor-pointer text-sm font-semibold text-primary">Pay bill with {diningDiscountPercent}% off</summary>
            <div className="mt-3"><BillPayment reservation={item.id} /></div>
          </details>}
          {item.can_cancel && <details>
            <summary className="cursor-pointer text-sm font-semibold text-primary">Cancel reservation</summary>
            <p className="my-2 text-sm text-muted">This frees the table for someone else.</p>
            <MemberAction label="Confirm cancellation" action={cancelReservation.bind(null, item.id)} />
          </details>}
          <p className="break-all text-xs text-muted">Reference {item.id}</p>
        </li>)}
      </ul> : <EmptyState title="Your reservations will appear here">Browse restaurants and cafés to reserve a table.</EmptyState>}
    </div>
  </MemberShell>;
}
