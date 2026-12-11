"use client";

import { useId, useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { submitSafetyReport } from "@/lib/safety/actions";
import { reportCategories, type ReportTarget } from "@/lib/validation/safety";

export function ReportFields({ category, reason, changeCategory, changeReason, pending }: {
  category: string; reason: string; changeCategory: (value: string) => void; changeReason: (value: string) => void; pending: boolean;
}) {
  const fieldId = useId();
  return <>
    <label className="block text-sm font-semibold" htmlFor={`${fieldId}-category`}>Category</label>
    <select id={`${fieldId}-category`} className="w-full rounded-lg border border-border bg-card p-2 text-sm"
      required disabled={pending} value={category} onChange={(event) => changeCategory(event.target.value)}>
      <option value="">Choose a reason</option>
      {Object.entries(reportCategories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
    <label className="block text-sm font-semibold" htmlFor={`${fieldId}-reason`}>What happened?</label>
    <textarea id={`${fieldId}-reason`} required maxLength={1000} rows={3} disabled={pending} value={reason}
      onChange={(event) => changeReason(event.target.value)} className="w-full rounded-lg border border-border bg-card p-2 text-sm" />
  </>;
}

export function ReportControl({ target, label, onReported }: { target: ReportTarget; label: string; onReported?: () => void }) {
  const [category, setCategory] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  if (sent) return <p role="status" className="mt-2 text-sm text-primary">Report sent privately.</p>;
  return <details className="mt-2 text-sm">
    <summary className="min-h-8 cursor-pointer rounded py-1 font-semibold text-primary"><Flag className="mr-1 inline size-3.5" aria-hidden="true" />{label}</summary>
    <form method="post" className="mt-2 w-full min-w-0 space-y-2" onSubmit={(event) => {
      event.preventDefault();
      setError("");
      start(async () => {
        try {
          const result = await submitSafetyReport({ target, category, reason });
          if (result.error) setError(result.error);
          else { setSent(true); onReported?.(); }
        } catch { setError("Could not send the report. Try again."); }
      });
    }}>
      <p className="text-sm text-muted">Only the moderation team receives your report. Reporting separates you from the other member.</p>
      <ReportFields category={category} reason={reason} changeCategory={setCategory} changeReason={setReason} pending={pending} />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Button type="submit" variant="outline" disabled={pending || !reason.trim() || !category}>{pending ? "Sending…" : "Send report"}</Button>
    </form>
  </details>;
}
