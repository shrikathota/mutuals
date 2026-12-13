"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Inbox, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { answerConnectionRequest } from "@/lib/connections/actions";
import type { ConnectionRequest } from "@/types/database";
import { ProfileSummary, SharedOverlaps } from "./profile-summary";

type Outcome = { accepted: string } | { declined: true };

function RequestCard({ request }: { request: ConnectionRequest }) {
  const router = useRouter();
  const [outcome, setOutcome] = useState<Outcome>();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function answer(accept: boolean) {
    setError("");
    start(async () => {
      try {
        const result = await answerConnectionRequest({ id: request.id, accept });
        if (result.error) setError(result.error);
        else if (result.connectionId) setOutcome({ accepted: result.connectionId });
        else setOutcome({ declined: true });
        router.refresh();
      } catch {
        setError("Your answer couldn’t be saved. Try again.");
      }
    });
  }

  return <li className="space-y-4 rounded-2xl border border-border bg-card p-5">
    <p className="text-sm text-muted">From your Table <span className="font-semibold text-primary">{request.table_name}</span></p>
    <ProfileSummary profile={request} />
    <SharedOverlaps items={request.shared_overlaps} />
    {outcome && "accepted" in outcome ? <p role="status" className="rounded-xl bg-secondary p-3 text-sm text-primary">
      You’re connected. <Link className="font-semibold underline" href={`/dashboard/connections/${outcome.accepted}/chat`}>Start the conversation</Link>
    </p> : outcome ? <p role="status" className="rounded-xl bg-secondary p-3 text-sm text-primary">
      Request declined. {request.display_name} won’t be told.
    </p> : <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={pending} onClick={() => answer(true)}><Check aria-hidden="true" />{pending ? "Saving…" : "Accept"}</Button>
      <Button type="button" variant="outline" disabled={pending} onClick={() => answer(false)}><X aria-hidden="true" />Decline</Button>
    </div>}
    {error && <ErrorMessage>{error}</ErrorMessage>}
  </li>;
}

export function ConnectionRequests({ items, ready = true }: { items: ConnectionRequest[]; ready?: boolean }) {
  return <section className="space-y-3" aria-labelledby="connection-requests">
    <h2 id="connection-requests" className="text-2xl">Connection requests</h2>
    <p className="text-sm text-muted">Accept to open a private conversation. If you decline, the sender is never told.</p>
    {!ready ? <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted">
      Connection requests aren’t set up on this database yet. Apply the latest Supabase migration to turn them on.
    </p> : items.length ? <ul className="grid gap-4 lg:grid-cols-2">
      {items.map((item) => <RequestCard key={item.id} request={item} />)}
    </ul> : <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted">
      <Inbox className="mb-2 size-5 text-primary" aria-hidden="true" />No requests waiting. When someone from your Table asks to connect, you’ll see it here.
    </p>}
  </section>;
}
