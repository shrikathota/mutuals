"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { money, simulatedNotice } from "@/lib/commerce/offers";
import { payBill } from "@/lib/dining/actions";
import { diningAmounts, diningDiscountPercent } from "@/lib/dining/rates";
import { rupeesToPaise } from "@/lib/dining/schema";

export function BillPayment({ reservation }: { reservation: string }) {
  const [raw, setRaw] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const bill = rupeesToPaise(raw);
  const amounts = bill === null ? null : diningAmounts(bill);
  return <form className="space-y-3" onSubmit={(event) => {
    event.preventDefault();
    if (!amounts) return setError("Enter the total bill between ₹1 and ₹1,00,000.");
    setError("");
    start(async () => {
      try {
        const result = await payBill({ reservation, bill: amounts.billPaise, payable: amounts.payablePaise, confirmed });
        if (result.error) setError(result.error);
      } catch {
        setError("Could not settle this bill. You can safely try again.");
      }
    });
  }}>
    <label className="block text-sm font-semibold text-primary">Total bill (₹)
      <input className="mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal" inputMode="decimal"
        value={raw} disabled={pending} onChange={(event) => setRaw(event.target.value)} placeholder="e.g. 1840"
        aria-invalid={raw.trim() !== "" && !amounts} />
    </label>
    {amounts && <dl className="space-y-1 border-y border-border py-3 text-sm text-primary">
      <div className="flex justify-between gap-3"><dt>Bill</dt><dd>{money(amounts.billPaise)}</dd></div>
      <div className="flex justify-between gap-3"><dt>Mutuals discount ({diningDiscountPercent}%)</dt><dd>− {money(amounts.discountPaise)}</dd></div>
      <div className="flex justify-between gap-3 font-semibold"><dt>You pay</dt><dd>{money(amounts.payablePaise)}</dd></div>
    </dl>}
    <p className="rounded-xl bg-secondary p-3 text-sm font-semibold text-primary">{simulatedNotice}</p>
    <label className="flex items-start gap-2 text-sm text-primary">
      <input className="mt-0.5 size-4 accent-primary" type="checkbox" required checked={confirmed} disabled={pending}
        onChange={(event) => setConfirmed(event.target.checked)} /> I understand this is a simulated payment.
    </label>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <Button type="submit" disabled={pending || !confirmed || !amounts}>{pending ? "Paying…" : amounts ? `Pay ${money(amounts.payablePaise)}` : "Pay bill"}</Button>
  </form>;
}
