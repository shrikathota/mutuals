"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Shield } from "lucide-react";
import { ReportFields } from "@/components/safety/report-control";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { endConnection } from "@/lib/connections/actions";
import { submitSafetyReport } from "@/lib/safety/actions";

const operations = {
  unmatch: { label: "Unmatch", summary: "Permanently end this connection and close the conversation for both of you." },
  block: { label: "Block", summary: "End this connection and prevent future interactions with this person." },
  report: { label: "Report", summary: "Send a private report to the moderation team and close this conversation." },
} as const;
type Operation = keyof typeof operations;

export function ConnectionControls({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Operation>();
  const [reason, setReason] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [closed, setClosed] = useState(false);

  if (closed) return <p role="status" className="text-sm text-muted">Connection closed.</p>;
  return <details className="rounded-xl border border-border px-3 py-2">
    <summary className="cursor-pointer text-sm font-semibold text-primary" aria-label={`Safety options for ${name}`}>
      <Shield className="mx-1 inline size-4" aria-hidden="true" /> Safety options
    </summary>
    {selected ? <form method="post" className="mt-3 space-y-3" onSubmit={(event) => {
      event.preventDefault();
      setError("");
      start(async () => {
        try {
          const result = selected === "report" ? await submitSafetyReport({ target: { scope: "connection", id }, category, reason })
            : await endConnection({ id, operation: selected });
          if (result.error) setError(result.error);
          else {
            setClosed(true);
            router.replace("/dashboard/connections");
            router.refresh();
          }
        } catch {
          setError("This action couldn’t be completed. Try again.");
        }
      });
    }}>
      <p className="text-sm text-muted">{operations[selected].summary}</p>
      {selected === "report" && <ReportFields category={category} reason={reason} changeCategory={setCategory} changeReason={setReason} pending={pending} />}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || (selected === "report" && (!reason.trim() || !category))}>
          {pending ? "Working…" : `Confirm ${operations[selected].label.toLowerCase()}`}
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => { setSelected(undefined); setError(""); setReason(""); setCategory(""); }}>Cancel</Button>
      </div>
    </form> : <div className="mt-2 flex flex-wrap gap-2">
      {(Object.keys(operations) as Operation[]).map((operation) =>
        <Button key={operation} type="button" variant="outline" onClick={() => setSelected(operation)}>{operations[operation].label}</Button>)}
    </div>}
  </details>;
}
