"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { LockKeyhole } from "lucide-react";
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
        setError("Your choices couldn’t be saved. Try again.");
      }
    });
  }

  return <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(seats); }}>
    <fieldset disabled={pending} className="space-y-3">
      <legend className="mb-3 text-xl font-semibold text-primary">Who would you like to get to know better?</legend>
      {options.length === 0 && <p className="rounded-2xl border border-border bg-card p-4 text-muted">There are currently no other eligible members at this Table.</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {options.map((option) => <article key={option.seat} className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <ProfileSummary profile={option} />
          <SharedOverlaps items={option.shared_overlaps} />
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-semibold text-primary">
            <input type="checkbox" className="size-4 accent-primary" checked={seats.includes(option.seat)} onChange={(event) => {
              const checked = event.currentTarget.checked;
              setSaved(false);
              setSeats((previous) => checked ? [...previous, option.seat] : previous.filter((seat) => seat !== option.seat));
            }} />
            Select {option.display_name}
          </label>
        </article>)}
      </div>
    </fieldset>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {saved && <p role="status" className="rounded-xl bg-secondary p-3 text-sm text-primary">Your private choices are saved. <Link className="font-semibold underline" href="/dashboard/connections">View Connections</Link></p>}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={pending}><LockKeyhole aria-hidden="true" />{pending ? "Saving…" : "Submit private picks"}</Button>
      <Button type="button" variant="outline" disabled={pending} onClick={() => { setSeats([]); setSaved(false); setError(""); }}>Select nobody</Button>
    </div>
  </form>;
}
