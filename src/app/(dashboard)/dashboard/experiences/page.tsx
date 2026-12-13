import Link from "next/link";
import { ExperienceGrid } from "@/components/experiences/experience-market";
import { ExperienceTabs } from "@/components/experiences/experience-tabs";
import { TableExperiencePlans } from "@/components/experiences/table-experience-plans";
import { MemberShell } from "@/components/layout/member-shell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { requireMember } from "@/lib/auth/account";
import { readCatalog } from "@/lib/commerce/data";
import { categories, money } from "@/lib/commerce/offers";

export const metadata = { title: "Experiences" };

const field = "mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal text-primary";

export default async function Experiences({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await requireMember("dashboard");
  const query = await searchParams;
  const [cities, tables] = await Promise.all([supabase.rpc("experience_cities"), supabase.rpc("my_table_history")]);
  if (cities.error) throw new Error("Could not load city filters.");
  if (tables.error) throw new Error("Could not load your Tables.");
  const joined = tables.data.filter((item) => !item.left_at);
  const table = joined.find((item) => ["forming", "active", "picking"].includes(item.phase)) ?? joined[0];
  const city = cities.data.find((item) => item.city === query.city)?.city ?? "";
  const category = typeof query.category === "string" && Object.hasOwn(categories, query.category) ? query.category : "";
  const priceSteps = [19900, 29900, 49900, 99900];
  const price = priceSteps.map(String).find((item) => item === query.price) ?? "";
  const items = await readCatalog(supabase, {
    ...(city && { city_filter: city }), ...(category && { category_filter: category }), ...(price && { max_price: Number(price) }),
  });
  return <MemberShell area="dashboard" active="experiences">
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-primary p-6 text-primary-foreground sm:p-9">
      <div><h1 className="text-4xl text-primary-foreground sm:text-5xl">Experiences</h1>
        <p className="mt-3 max-w-xl text-primary-foreground/90">Make a small-group plan around something you already enjoy. Every event is run by a verified club or member host. Invite your Table along or reserve a place yourself.</p>
      </div>
      <Button asChild variant="ghost" className="bg-card"><Link href="/dashboard/experiences/bookings">Booking history</Link></Button>
    </header>
    <ExperienceTabs active="events" />
    {table && <div className="mb-5"><TableExperiencePlans client={supabase} id={table.id} tableName={table.name} market /></div>}
    <form action="/dashboard/experiences" className="mb-5 grid items-end gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-sm font-semibold">City<select name="city" defaultValue={city} className={field}>
        <option value="">All cities</option>{cities.data.map((item) => <option key={item.city}>{item.city}</option>)}
      </select></label>
      <label className="text-sm font-semibold">Category<select name="category" defaultValue={category} className={field}>
        <option value="">All categories</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label className="text-sm font-semibold">Ticket price<select name="price" defaultValue={price} className={field}>
        <option value="">Any price</option>{priceSteps.map((value) => <option key={value} value={value}>Up to {money(value)}</option>)}
      </select></label>
      <div className="flex flex-wrap items-center gap-2"><Button type="submit">Apply filters</Button>
        {(city || category || price) && <Link href="/dashboard/experiences" className="text-sm font-semibold underline">Clear</Link>}
      </div>
    </form>
    {items.some((item) => item.is_demo) && <p className="mb-4 text-sm text-muted">Events marked Demo event use fictional hosts and venues.</p>}
    {items.length ? <ExperienceGrid items={items} /> : <EmptyState title="No experiences found">Try another city, category, or price.</EmptyState>}
  </MemberShell>;
}
