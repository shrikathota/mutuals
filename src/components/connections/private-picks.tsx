"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { savePrivatePicks } from "@/lib/connections/actions";
import type { PickOption } from "@/types/database";
import { ProfileSummary, SharedOverlaps } from "./profile-summary";

export function PrivatePicks({ id, options }: { id: string; options: PickOption[] }) {
  const [seats, setSeats] = useState(() => options.filter((option) => option.selected).map((option) => option.seat));
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function save(chosen: number[]) {
    setError("");
    setSaved(false);
    start(async () => {
      try {
        const result = await savePrivatePicks({ id, seats: chosen });
        if (result.error) setError(result.error);
        else {
          setSeats(chosen);
          setSaved(true);
        }
      } catch {
        setError("Your requests couldn’t be sent. Try again.");
      }
    });
  }

  return <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(seats); }}>
    <fieldset disabled={pending} className="space-y-3">
      <legend className="mb-1 text-xl font-semibold text-primary">Who would you like to get to know better?</legend>
      <p className="mb-3 text-sm text-muted">Choose up to five people, or nobody. Each person you choose gets a private connection request.</p>
      {options.length === 0 && <p className="rounded-2xl border border-border bg-card p-4 text-muted">There are currently no other eligible members at this Table.</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {options.map((option) => <article key={option.seat} className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <ProfileSummary profile={option} />
          <SharedOverlaps items={option.shared_overlaps} />
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-semibold text-primary">
            <input type="checkbox" className="size-4 accent-primary" checked={seats.includes(option.seat)}
              disabled={!seats.includes(option.seat) && seats.length >= 5} onChange={(event) => {
              const checked = event.currentTarget.checked;
              setSaved(false);
              setSeats((previous) => checked ? [...previous, option.seat] : previous.filter((seat) => seat !== option.seat));
            }} />
            Send {option.display_name} a request
          </label>
        </article>)}
      </div>
    </fieldset>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {saved && <p role="status" className="rounded-xl bg-secondary p-3 text-sm text-primary">Your connection requests are sent. You’ll be notified when someone accepts. <Link className="font-semibold underline" href="/dashboard/connections">View Connections</Link></p>}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={pending}><Send aria-hidden="true" />{pending ? "Sending…" : "Send connection requests"}</Button>
      <Button type="button" variant="outline" disabled={pending} onClick={() => { setSeats([]); setSaved(false); setError(""); }}>Choose nobody</Button>
    </div>
  </form>;
}
