import Link from "next/link";
import { Clock, IndianRupee, MapPin, UsersRound } from "lucide-react";
import { OpeningHours, kindLabel } from "@/components/dining/restaurant-grid";
import { ReservationForm } from "@/components/dining/reservation-form";
import { MemberShell } from "@/components/layout/member-shell";
import { Button } from "@/components/ui/button";
import { requireMember } from "@/lib/auth/account";
import { money } from "@/lib/commerce/offers";
import { readRestaurant, readSlots } from "@/lib/dining/data";
import { diningDiscountPercent } from "@/lib/dining/rates";
import { reservationWindowDays } from "@/lib/dining/schema";

export const metadata = { title: "Reserve a table" };

const field = "mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal text-primary";
const dayLabel = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** The next reservation dates in IST, as YYYY-MM-DD. */
function bookableDates() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const start = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: reservationWindowDays }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
}

export default async function RestaurantDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { supabase } = await requireMember("dashboard");
  const restaurant = await readRestaurant(supabase, id);
  const dates = bookableDates();
  const date = dates.find((item) => item === query.date) ?? dates[0];
  const slots = await readSlots(supabase, id, date);
  return <MemberShell area="dashboard" active="experiences">
    <Link href="/dashboard/experiences/restaurants" className="text-sm font-semibold text-primary underline">Back to restaurants</Link>
    <header className="my-5 rounded-3xl bg-primary p-6 text-primary-foreground sm:p-9">
      <p className="text-sm font-semibold text-honey">{kindLabel(restaurant.kind)} · {restaurant.cuisine}{restaurant.is_demo && " · Demo venue"}</p>
      <h1 className="mt-2 text-4xl text-primary-foreground sm:text-5xl">{restaurant.name}</h1>
      <p className="mt-3 max-w-xl leading-relaxed">{restaurant.description}</p>
    </header>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl">The details</h2>
          <p className="flex items-start gap-2"><MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />{restaurant.address}</p>
          <p className="flex items-start gap-2"><Clock className="size-5 shrink-0 text-primary" aria-hidden="true" />Open <OpeningHours opensAt={restaurant.opens_at} closesAt={restaurant.closes_at} /> IST</p>
          <p className="flex items-start gap-2"><IndianRupee className="size-5 shrink-0 text-primary" aria-hidden="true" />About {money(restaurant.cost_for_two_paise)} for two</p>
          <p className="flex items-start gap-2"><UsersRound className="size-5 shrink-0 text-primary" aria-hidden="true" />Tables for up to {restaurant.max_party_size}</p>
          {restaurant.is_demo && <p className="text-sm font-medium text-primary">This venue is fictional demo data.</p>}
        </section>
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl">How the Mutuals offer works</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed">
            <li>Reserve a table here. Reserving is free.</li>
            <li>When you finish your meal, open My reservations and enter the total bill.</li>
            <li>Pay through Mutuals and {diningDiscountPercent}% comes off the whole bill.</li>
          </ol>
          <p className="text-sm text-muted">Payments are simulated in this demo. No real money moves.</p>
        </section>
      </div>
      <aside>
        <section id="reserve" className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl">Reserve a table</h2>
          <form action={`/dashboard/experiences/restaurants/${id}`} className="flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 text-sm font-semibold">Date
              <select name="date" defaultValue={date} className={field}>
                {dates.map((item) => <option key={item} value={item}>{dayLabel.format(new Date(`${item}T00:00:00Z`))}</option>)}
              </select>
            </label>
            <Button type="submit" variant="outline">Show times</Button>
          </form>
          <ReservationForm key={date} restaurant={id} slots={slots} maxParty={restaurant.max_party_size} />
        </section>
      </aside>
    </div>
  </MemberShell>;
}
