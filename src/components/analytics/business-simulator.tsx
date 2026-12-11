"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { projectEconomics, scenario, type Scenario } from "@/lib/commerce/economics";
import { money } from "@/lib/commerce/offers";

const fields = [
  ["audience", "Eligible audience", 0, 100_000_000, 1], ["optIn", "Opt-in rate (%)", 0, 100, 0.1],
  ["active", "Active user rate (%)", 0, 100, 0.1], ["conversion", "Paid conversion rate (%)", 0, 100, 0.1],
  ["ticketRupees", "Average ticket (₹)", 199, 299, 0.01], ["commission", "Commission (%)", 0, 100, 0.1],
  ["passes", "Monthly extra pass purchases", 0, 100_000_000, 1], ["fixedRupees", "Monthly fixed operating costs (₹)", 0, 100_000_000, 1],
  ["sponsorshipRupees", "Monthly hypothetical sponsorship (₹)", 0, 100_000_000, 1],
  ["variableCostPercent", "Variable cost (% of platform revenue)", 0, 100, 0.1],
] as const;

export function BusinessSimulator({ defaults }: { defaults: Scenario }) {
  const [edits, setEdits] = useState<Partial<Record<keyof Scenario, string>>>({});
  const parsed = scenario.safeParse(Object.fromEntries(fields.map(([key]) => [
    key, edits[key] === undefined ? defaults[key] : edits[key].trim() ? Number(edits[key]) : NaN,
  ])));
  const result = parsed.success ? projectEconomics(parsed.data) : null;
  const outputs = result && [
    ["Estimated active users", result.activeUsers.toLocaleString("en-IN")], ["Monthly bookings", result.bookings.toLocaleString("en-IN")],
    ["Gross ticket booking value", money(result.bookingPaise)], ["Gross transaction value", money(result.transactionPaise)],
    ["Platform commission", money(result.commissionPaise)],
    ["Extra Table Pass revenue", money(result.passPaise)], ["Hypothetical sponsorship", money(result.sponsorshipPaise)],
    ["Total platform revenue", money(result.platformPaise)], ["Estimated operating costs", money(result.operatingCostsPaise)],
    ["Contribution margin", money(result.contributionPaise)], ["Operating profit or loss", money(result.profitPaise)],
    ["Break-even bookings per month", result.breakEvenBookings?.toLocaleString("en-IN") ?? "Unreachable with these assumptions"],
  ];
  return <section className="space-y-4 rounded-3xl border border-border bg-card p-5 sm:p-7" aria-labelledby="simulator-title">
    <div><h2 id="simulator-title" className="text-3xl">Unit economics simulator</h2>
      <p className="mt-2 text-sm text-muted">Hypothetical monthly projections. Change the assumptions to see how many bookings the model needs to break even.</p></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(([key, label, min, max, step]) => <label key={key} className="space-y-1 text-sm font-semibold text-primary">
        <span className="block">{label}</span>
        <input className="w-full rounded-xl border border-border bg-background px-3 py-2" type="number" min={min} max={max} step={step}
          aria-invalid={!parsed.success && parsed.error.issues.some((issue) => issue.path[0] === key)}
          value={edits[key] ?? defaults[key]} onChange={(event) => setEdits({ ...edits, [key]: event.target.value })} />
      </label>)}
    </div>
    <Button variant="outline" type="button" disabled={!Object.keys(edits).length} onClick={() => setEdits({})}>Reset assumptions</Button>
    {outputs ? <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Hypothetical monthly projections" aria-live="polite">
      {outputs.map(([label, value]) => <div key={label} className="rounded-xl bg-secondary p-3 text-primary">
        <dt className="text-sm">{label}</dt><dd className="mt-1 font-semibold">{value}</dd>
      </div>)}
    </dl> : <p role="status" className="text-sm text-muted">Enter a value within the allowed range for each assumption.</p>}
  </section>;
}
