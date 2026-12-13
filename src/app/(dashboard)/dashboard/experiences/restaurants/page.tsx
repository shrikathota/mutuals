import Link from "next/link";
import { RestaurantGrid } from "@/components/dining/restaurant-grid";
import { ExperienceTabs } from "@/components/experiences/experience-tabs";
import { MemberShell } from "@/components/layout/member-shell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { requireMember } from "@/lib/auth/account";
import { readRestaurantCities, readRestaurants } from "@/lib/dining/data";
import { diningDiscountPercent } from "@/lib/dining/rates";
import { restaurantKinds } from "@/lib/dining/schema";

export const metadata = { title: "Restaurants and cafés" };

const field = "mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal text-primary";

export default async function Restaurants({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await requireMember("dashboard");
  const [query, cities] = await Promise.all([searchParams, readRestaurantCities(supabase)]);
  const city = cities.find((item) => item === query.city) ?? "";
  const kind = typeof query.kind === "string" && Object.hasOwn(restaurantKinds, query.kind) ? query.kind : "";
  const items = await readRestaurants(supabase, { ...(city && { city_filter: city }), ...(kind && { kind_filter: kind }) });
  return <MemberShell area="dashboard" active="experiences">
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-primary p-6 text-primary-foreground sm:p-9">
      <div><h1 className="text-4xl text-primary-foreground sm:text-5xl">Restaurants & cafés</h1>
        <p className="mt-3 max-w-xl text-primary-foreground/90">Reserve a table for a meal with your Table or a new friend. Book through Mutuals and get {diningDiscountPercent}% off your total bill.</p>
      </div>
      <Button asChild variant="ghost" className="bg-card"><Link href="/dashboard/experiences/restaurants/reservations">My reservations</Link></Button>
    </header>
    <ExperienceTabs active="restaurants" />
    <form action="/dashboard/experiences/restaurants" className="mb-5 grid items-end gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
      <label className="text-sm font-semibold">City<select name="city" defaultValue={city} className={field}>
        <option value="">All cities</option>{cities.map((item) => <option key={item}>{item}</option>)}
      </select></label>
      <label className="text-sm font-semibold">Type<select name="kind" defaultValue={kind} className={field}>
        <option value="">Restaurants and cafés</option>{Object.entries(restaurantKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <div className="flex flex-wrap items-center gap-2"><Button type="submit">Apply filters</Button>
        {(city || kind) && <Link href="/dashboard/experiences/restaurants" className="text-sm font-semibold underline">Clear</Link>}
      </div>
    </form>
    {items.some((item) => item.is_demo) && <p className="mb-4 text-sm text-muted">Venues marked Demo venue are fictional. Reservations and payments are simulated.</p>}
    {items.length ? <RestaurantGrid items={items} /> : <EmptyState title="No restaurants found">
      {city || kind ? "Try another city or type." : "Partner restaurants and cafés will appear here."}
    </EmptyState>}
  </MemberShell>;
}
