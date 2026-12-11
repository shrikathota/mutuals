"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { bookExperience, buyPass } from "@/lib/commerce/actions";
import { money, simulatedNotice } from "@/lib/commerce/offers";

type Offer = { kind: "ticket"; id: string; price: number } | { kind: "pass"; cycle: string; price: number };

export function CommerceCheckout({ offer }: { offer: Offer }) {
  const router = useRouter();
  const requestId = useRef<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return <form className="space-y-4" onSubmit={(event) => {
    event.preventDefault();
    setError("");
    start(async () => {
      try {
        requestId.current ??= crypto.randomUUID();
        const result = offer.kind === "ticket"
          ? await bookExperience({ id: offer.id, price: offer.price, requestId: requestId.current, confirmed })
          : await buyPass({ cycle: offer.cycle, price: offer.price, confirmed });
        if (result.error || !result.id) return setError(result.error ?? "Could not confirm this checkout.");
        const next = offer.kind === "ticket" ? "/dashboard/experiences/bookings" : "/dashboard/table/passes";
        router.replace(`${next}?confirmed=${result.id}`);
      } catch {
        setError("Could not confirm this checkout. You can safely try again.");
      }
    });
  }}>
    <div className="flex flex-wrap justify-between gap-2 border-y border-border py-4 text-primary">
      <span className="font-medium">{offer.kind === "ticket" ? "One ticket" : "One Extra Table Pass"}</span><strong>{money(offer.price)}</strong>
    </div>
    <p className="rounded-xl bg-secondary p-3 text-sm font-semibold text-primary">{simulatedNotice}</p>
    <label className="flex items-start gap-2 text-sm text-primary">
      <input className="mt-0.5 size-4 accent-primary" type="checkbox" required checked={confirmed} disabled={pending}
        onChange={(event) => setConfirmed(event.target.checked)} /> I understand this is a simulated checkout.
    </label>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <Button disabled={pending || !confirmed} type="submit">{pending ? "Confirming…" : "Confirm simulated payment"}</Button>
  </form>;
}
