"use client";

import { useState, useTransition } from "react";
import { Flag, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { leaveTable, reportTableMember } from "@/lib/table/actions";

export function ReportMember({ tableId, seat, name }: { tableId: string; seat: number; name: string }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <details className="mt-3 text-sm">
    <summary className="cursor-pointer rounded font-medium text-muted">
      <Flag className="mr-1 inline size-3.5" aria-hidden="true" /> Report <span className="sr-only">{name}</span>
    </summary>
    <form method="post" className="mt-2 space-y-2" onSubmit={(event) => {
      event.preventDefault();
      setError("");
      start(async () => {
        const result = await reportTableMember({ id: tableId, seat, reason });
        if (result.error) setError(result.error);
        else toast.success("Report sent privately");
      });
    }}>
      <label htmlFor={`report-${seat}`} className="block font-semibold">What happened?</label>
      <textarea id={`report-${seat}`} maxLength={1000} rows={3} required value={reason}
        onChange={(event) => setReason(event.target.value)}
        className="w-full rounded-lg border border-border bg-card p-2" />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Button type="submit" variant="outline" disabled={pending || !reason.trim()}>{pending ? "Sending…" : "Send report"}</Button>
    </form>
  </details>;
}

export function LeaveTable({ id }: { id: string }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <details className="rounded-2xl border border-border bg-card p-4">
    <summary className="w-fit cursor-pointer rounded text-sm font-semibold text-destructive">
      <LogOut className="mr-1 inline size-4" aria-hidden="true" /> Leave Table
    </summary>
    <p className="my-3 text-sm text-muted">Your seat stays in your history. Leaving ends access to this Table’s chat and roster.</p>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <Button type="button" variant="outline" disabled={pending} onClick={() => {
      setError("");
      start(async () => {
        const result = await leaveTable(id);
        if (result?.error) setError(result.error);
      });
    }}>{pending ? "Leaving…" : "Confirm leaving"}</Button>
  </details>;
}
