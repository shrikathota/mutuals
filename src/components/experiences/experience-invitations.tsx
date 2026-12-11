"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { inviteTable } from "@/lib/commerce/actions";

export function InviteExperience({ experience, tables }: { experience: string; tables: { id: string; name: string }[] }) {
  const [error, setError] = useState("");
  const [shared, setShared] = useState(false);
  const [pending, start] = useTransition();
  if (!tables.length) return <p className="text-sm text-muted">When your Table is open, you can invite it to discuss this experience.</p>;
  return <form className="space-y-3" onSubmit={(event) => {
    event.preventDefault();
    const table = new FormData(event.currentTarget).get("table");
    setError("");
    setShared(false);
    start(async () => {
      try {
        const result = await inviteTable({ table, experience });
        if (result.error) setError(result.error);
        else setShared(true);
      } catch {
        setError("Could not share the invitation. Try again.");
      }
    });
  }}>
    <label className="block space-y-2 text-sm font-semibold text-primary">
      <span>Choose your Table</span>
      <select className="block w-full rounded-xl border border-border bg-background px-3 py-2" name="table" disabled={pending}>
        {tables.map((table) => <option key={table.id} value={table.id}>{table.name}</option>)}
      </select>
    </label>
    <Button variant="outline" disabled={pending}>{pending ? "Sharing…" : "Invite my Table"}</Button>
    {shared && <p role="status" className="text-sm text-primary">Your invitation is in the Table. Each member can book their own ticket.</p>}
    {error && <ErrorMessage>{error}</ErrorMessage>}
  </form>;
}
