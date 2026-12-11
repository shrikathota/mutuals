import { redirect } from "next/navigation";
import { BusinessCharts } from "@/components/analytics/business-charts";
import { BusinessSimulator } from "@/components/analytics/business-simulator";
import { MemberShell } from "@/components/layout/member-shell";
import { checkAccess, getVerifiedUser } from "@/lib/auth/account";
import { simulatedRevenue } from "@/lib/commerce/economics";
import { businessAssumptions, readBusinessMetrics } from "@/lib/commerce/metrics";
import { cycleDate, money } from "@/lib/commerce/offers";

export const metadata = { title: "Business dashboard" };
const number = new Intl.NumberFormat("en-IN");

export default async function Admin() {
  await checkAccess("admin");
  const current = await getVerifiedUser();
  if (!current) redirect("/login");
  const data = await readBusinessMetrics(current.supabase);
  const defaults = businessAssumptions();
  const revenue = simulatedRevenue(data.bookingPaise, data.passPaise, defaults.commission);
  const participation = data.seats ? number.format(Math.round(data.participated / data.seats * 100)) + "%" : "—";
  const metrics = [
    ["Registered users", data.registered], ["Completed profiles", data.completed], ["Weekly active users", data.weeklyActive],
    ["Eligible queue entries", data.queueSize], ["Tables formed", data.tables],
    ["Table participation rate", participation], ["Group messages", data.messages], ["Mutual matches", data.matches],
    ["Confirmed experience bookings", data.bookings], ["Simulated gross booking value", money(revenue.bookingPaise)],
    ["Simulated commission revenue", money(revenue.commissionPaise)], ["Simulated extra Table revenue", money(revenue.passPaise)],
    ["Total simulated platform revenue", money(revenue.platformPaise)],
  ];
  return <MemberShell area="admin">
    <div className="space-y-6">
      <header className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
        <h1 className="text-4xl text-primary-foreground sm:text-5xl">Business dashboard</h1>
        <p className="mt-3 max-w-xl">{data.demo ? "Synthetic workspace activity." : "Recorded application activity."} All financial figures are simulated. Queue cycle starts {cycleDate.format(new Date(data.queueCycle))}.</p>
      </header>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(([label, value]) => <div key={label} className="rounded-2xl border border-border bg-card p-4">
          <dt className="text-sm text-muted">{label}</dt><dd className="mt-2 wrap-break-word text-2xl font-semibold text-primary">{typeof value === "number" ? number.format(value) : value}</dd>
        </div>)}
      </dl>
      <p className="text-sm text-muted">Weekly active users reflect the last seven days of recorded participation, queue opt-ins, onboarding, and simulated checkout. Other totals are cumulative except the current queue. Commission uses the {defaults.commission}% model rate.</p>
      <BusinessCharts data={data} revenue={[
        { name: "Ticket commission", value: revenue.commissionPaise }, { name: "Extra Table Passes", value: revenue.passPaise },
      ]} />
      <BusinessSimulator defaults={defaults} />
    </div>
  </MemberShell>;
}
