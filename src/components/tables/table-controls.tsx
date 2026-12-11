"use client";

import { useState, useTransition } from "react";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { ReportControl } from "@/components/safety/report-control";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { blockTableMember } from "@/lib/safety/actions";
import { leaveTable } from "@/lib/table/actions";

export function ReportMember({ tableId, seat, name }: { tableId: string; seat: number; name: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <div className="space-y-1">
    <ReportControl target={{ scope: "table", id: tableId, seat }} label={`Report ${name}`} onReported={() => router.refresh()} />
    <details className="text-sm">
      <summary className="min-h-8 cursor-pointer py-1 font-semibold text-primary">Block {name}</summary>
      <p className="mb-2 text-muted">This prevents future match and messaging access between you. You can unblock them in Settings.</p>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Button type="button" variant="outline" disabled={pending} onClick={() => {
        setError("");
        start(async () => {
          try {
            const result = await blockTableMember({ id: tableId, seat });
            if (result.error) setError(result.error);
            else router.refresh();
          } catch { setError("Could not block this member. Try again."); }
        });
      }}>{pending ? "Blocking…" : "Confirm block"}</Button>
    </details>
  </div>;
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
