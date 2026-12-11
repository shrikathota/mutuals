"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { reviewSafetyReport } from "@/lib/safety/actions";
import { moderationStatuses } from "@/lib/validation/safety";
import type { ModerationReport } from "@/types/database";

export function ModerationForm({ report }: { report: ModerationReport }) {
  const id = useId();
  const [status, setStatus] = useState(report.status);
  const [note, setNote] = useState(report.resolution_note ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const needsNote = status === "resolved" || status === "dismissed";
  return <form method="post" className="space-y-3 border-t border-border pt-3" onSubmit={(event) => {
    event.preventDefault();
    setError("");
    start(async () => {
      try {
        const result = await reviewSafetyReport({ id: report.id, version: report.updated_at, status, note });
        if (result.error) setError(result.error);
      } catch { setError("Could not update the report. Refresh and try again."); }
    });
  }}>
    <label className="block text-sm font-semibold" htmlFor={`${id}-status`}>Report status</label>
    <select id={`${id}-status`} className="rounded-xl border border-border bg-background p-2" value={status}
      disabled={pending} onChange={(event) => setStatus(event.target.value)}>
      {Object.entries(moderationStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
    <label className="block text-sm font-semibold" htmlFor={`${id}-note`}>Resolution note</label>
    <textarea id={`${id}-note`} className="w-full rounded-xl border border-border bg-background p-2" rows={2}
      value={note} required={needsNote} maxLength={1500} disabled={pending} onChange={(event) => setNote(event.target.value)} />
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <Button type="submit" variant="outline" disabled={pending || (needsNote && !note.trim()) || (status === report.status && note === (report.resolution_note ?? ""))}>
      {pending ? "Saving…" : "Save review"}
    </Button>
  </form>;
}
