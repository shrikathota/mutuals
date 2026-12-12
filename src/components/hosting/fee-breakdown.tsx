import { eventFees, hostFeePercent } from "@/lib/hosting/fees";
import { money } from "@/lib/commerce/offers";

export function FeeBreakdown({ pricePaise, capacity, ticketsSold }: { pricePaise: number; capacity: number; ticketsSold?: number }) {
  const valid = Number.isFinite(pricePaise) && Number.isFinite(capacity) && pricePaise > 0 && capacity > 0;
  const fees = eventFees(valid ? pricePaise : 0, valid ? capacity : 0, ticketsSold ?? 0);
  const rows: [string, string][] = ticketsSold === undefined ? [
    ["Maximum gross if every ticket sells", `${money(fees.maxGrossPaise)} (${capacity || 0} × ${money(valid ? pricePaise : 0)})`],
    [`Mutuals fee if all sell (${hostFeePercent}%)`, money(fees.feeIfSoldOutPaise)],
    ["Your payout if all sell", money(fees.payoutIfSoldOutPaise)],
  ] : [
    ["Tickets sold", `${ticketsSold} of ${capacity}`],
    ["Gross ticket revenue", money(fees.grossPaise)],
    [`Mutuals fee (${hostFeePercent}% of tickets sold)`, money(fees.feePaise)],
    ["Your payout", money(fees.payoutPaise)],
  ];
  return <dl className="space-y-1 rounded-xl bg-secondary p-3 text-sm text-primary" aria-live="polite">
    {rows.map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-2">
      <dt>{label}</dt><dd className="font-semibold">{value}</dd>
    </div>)}
    <p className="pt-1 text-xs text-muted">The {hostFeePercent}% fee applies only to tickets actually sold, never to unsold capacity. Payments are simulated.</p>
  </dl>;
}
