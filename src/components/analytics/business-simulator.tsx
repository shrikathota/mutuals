"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { projectEconomics, scenario, type Scenario } from "@/lib/commerce/economics";
import { diningCommissionPercent } from "@/lib/dining/rates";
import { extraPassPrice, money } from "@/lib/commerce/offers";

const fields = [
  ["audience", "Eligible audience", 0, 100_000_000, 1], ["optIn", "Opt-in rate (%)", 0, 100, 0.1],
  ["active", "Active user rate (%)", 0, 100, 0.1], ["conversion", "Ticket conversion rate (%)", 0, 100, 0.1],
  ["ticketRupees", "Average hosted ticket (₹)", 49, 5000, 1], ["hostFeePercent", "Host fee (% of tickets sold)", 0, 100, 0.1],
  ["paidReservations", "Restaurant bills settled", 0, 100_000_000, 1],
  ["averageBillRupees", "Average bill before discount (₹)", 1, 100_000, 1],
  ["passes", "Extra Table Passes sold", 0, 100_000_000, 1],
] as const;

export function BusinessSimulator({ defaults }: { defaults: Scenario }) {
  const [edits, setEdits] = useState<Partial<Record<keyof Scenario, string>>>({});
  const parsed = scenario.safeParse(Object.fromEntries(fields.map(([key]) => [
    key, edits[key] === undefined ? defaults[key] : edits[key].trim() ? Number(edits[key]) : NaN,
  ])));
  const result = parsed.success ? projectEconomics(parsed.data) : null;
  const sources = result ? [
    { label: "Ticket commission", amount: result.hostFeePaise },
    { label: "Dining commission", amount: result.diningCommissionPaise },
    { label: "Extra Table Passes", amount: result.passPaise },
  ].filter(({ amount }) => amount > 0) : [];
  return <section className="space-y-4 rounded-3xl border border-border bg-card p-5 sm:p-7" aria-labelledby="simulator-title">
    <div><h2 id="simulator-title" className="text-3xl">Monthly revenue simulator</h2>
      <p className="mt-2 text-sm text-muted">Simulated revenue from hosted ticket sales, {diningCommissionPercent}% of settled restaurant bills and {money(extraPassPrice)} per Extra Table Pass. Each member’s first Table of the week is free.</p></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(([key, label, min, max, step]) => <label key={key} className="space-y-1 text-sm font-semibold text-primary">
        <span className="block">{label}</span>
        <input className="w-full rounded-xl border border-border bg-background px-3 py-2" type="number" min={min} max={max} step={step}
          aria-invalid={!parsed.success && parsed.error.issues.some((issue) => issue.path[0] === key)}
          value={edits[key] ?? defaults[key]} onChange={(event) => setEdits({ ...edits, [key]: event.target.value })} />
      </label>)}
    </div>
    <Button variant="outline" type="button" disabled={!Object.keys(edits).length} onClick={() => setEdits({})}>Reset assumptions</Button>
    {result ? <div className="space-y-3" aria-live="polite">
      <p className="text-sm text-muted">{result.activeUsers.toLocaleString("en-IN")} active users · {result.bookings.toLocaleString("en-IN")} tickets sold · {money(result.hostedBookingPaise)} in ticket sales · {money(result.hostPayoutPaise)} paid to hosts</p>
      <div className="rounded-2xl bg-secondary p-5 text-primary">
        <h3 className="text-xl">Simulated monthly revenue</h3>
        <p className="mt-1 text-3xl font-semibold">{money(result.platformPaise)}</p>
        <p className="mt-2 text-sm">{sources.length > 1
          ? sources.map(({ label, amount }) => label + " " + money(amount)).join(" + ")
          : sources[0]?.label ?? "No revenue from these assumptions."}</p>
      </div>
    </div> : <p role="status" className="text-sm text-muted">Enter a value within the allowed range for each assumption.</p>}
  </section>;
}
