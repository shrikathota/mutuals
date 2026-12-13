"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { reserveTable } from "@/lib/dining/actions";
import type { RestaurantSlot } from "@/types/database";

const field = "mt-1 block w-full rounded-xl border border-border bg-background px-3 py-2.5 font-normal text-primary";
const time = new Intl.DateTimeFormat("en-IN", { timeStyle: "short", timeZone: "Asia/Kolkata" });

export function ReservationForm({ restaurant, slots, maxParty }: { restaurant: string; slots: RestaurantSlot[]; maxParty: number }) {
  const router = useRouter();
  const requestId = useRef<string | null>(null);
  const open = slots.filter((slot) => slot.remaining > 0);
  const [startsAt, setStartsAt] = useState(open[0]?.starts_at ?? "");
  const [party, setParty] = useState(Math.min(2, maxParty));
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  if (!open.length) return <p className="text-sm font-medium text-primary">No tables are free on this day. Try another date.</p>;
  return <form className="space-y-4" onSubmit={(event) => {
    event.preventDefault();
    setError("");
    start(async () => {
      try {
        requestId.current ??= crypto.randomUUID();
        const result = await reserveTable({ restaurant, requestId: requestId.current, startsAt, party, note });
        if (result.error || !result.id) {
          requestId.current = null;
          return setError(result.error ?? "Could not reserve this table.");
        }
        router.replace(`/dashboard/experiences/restaurants/reservations?reserved=${result.id}`);
      } catch {
        setError("Could not reserve this table. You can safely try again.");
      }
    });
  }}>
    <label className="block text-sm font-semibold">Time
      <select className={field} value={startsAt} disabled={pending} onChange={(event) => setStartsAt(event.target.value)}>
        {open.map((slot) => <option key={slot.starts_at} value={slot.starts_at}>{time.format(new Date(slot.starts_at))}</option>)}
      </select>
    </label>
    <label className="block text-sm font-semibold">Guests
      <select className={field} value={party} disabled={pending} onChange={(event) => setParty(Number(event.target.value))}>
        {Array.from({ length: maxParty }, (_, i) => i + 1).map((size) => <option key={size} value={size}>{size} {size === 1 ? "guest" : "guests"}</option>)}
      </select>
    </label>
    <label className="block text-sm font-semibold">Note for the restaurant <span className="font-normal text-muted">(optional)</span>
      <textarea className={field} rows={2} maxLength={300} value={note} disabled={pending} onChange={(event) => setNote(event.target.value)}
        placeholder="Seating preference or an occasion" />
    </label>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <Button type="submit" disabled={pending || !startsAt}>{pending ? "Reserving…" : "Reserve table"}</Button>
    <p className="text-xs text-muted">Reserving is free. You pay the restaurant bill through Mutuals when you dine.</p>
  </form>;
}
