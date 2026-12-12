"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { reviewHostApplication } from "@/lib/hosting/actions";

export function HostReviewForm({ id, version, status }: { id: string; version: string; status: string }) {
  const field = useId();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const review = (approve: boolean) => {
    setError("");
    if (!approve && !note.trim()) return setError("Give a reason for rejecting so the applicant knows what to fix.");
    start(async () => {
      try {
        const result = await reviewHostApplication({ id, version, approve, note });
        if (result.error) setError(result.error);
      } catch { setError("Could not save the review. Refresh and try again."); }
    });
  };
  return <form className="space-y-3 border-t border-border pt-3" onSubmit={(event) => event.preventDefault()}>
    <label htmlFor={field} className="block text-sm font-semibold">Review note <span className="font-normal text-muted">(required to reject; sent to the applicant)</span></label>
    <textarea id={field} rows={2} maxLength={1000} value={note} disabled={pending} onChange={(event) => setNote(event.target.value)}
      className="w-full rounded-xl border border-border bg-background p-2" />
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <div className="flex flex-wrap gap-2">
      {status !== "approved" && <Button type="button" disabled={pending} onClick={() => review(true)}>{pending ? "Saving…" : "Approve host"}</Button>}
      {status !== "rejected" && <Button type="button" variant="outline" disabled={pending} onClick={() => review(false)}>
        {status === "approved" ? "Revoke verification" : "Reject"}</Button>}
    </div>
  </form>;
}
