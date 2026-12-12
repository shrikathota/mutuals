import { redirect } from "next/navigation";
import { BusinessCharts } from "@/components/analytics/business-charts";
import { BusinessSimulator } from "@/components/analytics/business-simulator";
import { MemberShell } from "@/components/layout/member-shell";
import { checkAccess, getVerifiedUser } from "@/lib/auth/account";
import { simulatedRevenue } from "@/lib/commerce/economics";
import { businessAssumptions, readBusinessMetrics } from "@/lib/commerce/metrics";
import { cycleDate, money } from "@/lib/commerce/offers";
import { hostFeePercent } from "@/lib/hosting/fees";

export const metadata = { title: "Business dashboard" };
const number = new Intl.NumberFormat("en-IN");

export default async function Admin() {
  await checkAccess("admin");
  const current = await getVerifiedUser();
  if (!current) redirect("/login");
  const data = await readBusinessMetrics(current.supabase);
  const defaults = businessAssumptions();
  const revenue = simulatedRevenue(data.hostedBookingPaise, hostFeePercent);
  const participation = data.seats ? number.format(Math.round(data.participated / data.seats * 100)) + "%" : "—";
  const metrics = [
    ["Registered users", data.registered], ["Completed profiles", data.completed], ["Weekly active users", data.weeklyActive],
    ["Eligible queue entries", data.queueSize], ["Tables formed", data.tables],
    ["Table participation rate", participation], ["Group messages", data.messages], ["Mutual matches", data.matches],
    ["Verified hosts", data.verifiedHosts], ["Host requests to review", data.pendingHosts], ["Published hosted events", data.hostedEvents],
    ["Confirmed ticket bookings", data.bookings], ["Simulated hosted ticket sales", money(revenue.hostedBookingPaise)],
    [`Simulated host fee revenue (${hostFeePercent}%)`, money(revenue.hostFeePaise)], ["Simulated host payouts", money(revenue.hostPayoutPaise)],
    ["Total simulated platform revenue", money(revenue.platformPaise)], ["Extra Table Passes issued", data.passes],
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
      <p className="text-sm text-muted">Weekly active users reflect the last seven days of recorded participation, queue opt-ins, onboarding, and simulated checkout. Other totals are cumulative except the current queue. Platform revenue is the {hostFeePercent}% host fee on tickets actually sold for verified hosts’ events; unsold capacity earns nothing. Extra Table Passes are a simulated member perk and are not counted as revenue.</p>
      <BusinessCharts data={data} revenue={[
        { name: "Hosted ticket sales", value: revenue.hostedBookingPaise }, { name: "Host payouts", value: revenue.hostPayoutPaise },
        { name: `Host fees (${hostFeePercent}%)`, value: revenue.hostFeePaise },
      ]} />
      <BusinessSimulator defaults={defaults} />
    </div>
  </MemberShell>;
}
