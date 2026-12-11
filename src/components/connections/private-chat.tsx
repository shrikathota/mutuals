"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { ChatFeed } from "@/components/chat/chat-feed";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { useLiveChannel } from "@/hooks/use-table-live";
import { loadPrivateMessages, sendPrivateMessage } from "@/lib/connections/actions";
import type { TableChatMessage } from "@/types/database";

type Feed = { messages: TableChatMessage[]; hasOlder: boolean };

function merge(first: TableChatMessage[], second: TableChatMessage[]) {
  return [...new Map([...first, ...second].map((item) => [item.id, item])).values()]
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}

export function PrivateChat({ id, initialFeed }: { id: string; initialFeed: Feed }) {
  const [feed, setFeed] = useState(initialFeed);
  const [error, setError] = useState("");
  const [closed, setClosed] = useState(false);
  const refreshId = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++refreshId.current;
    try {
      const result = await loadPrivateMessages(id);
      if (request !== refreshId.current) return;
      if (result.unavailable) {
        setClosed(true);
        setFeed({ messages: [], hasOlder: false });
      } else if (result.feed) {
        const latest = result.feed;
        setError("");
        setFeed((previous) => latest.messages.some((item) => previous.messages.some((old) => old.id === item.id))
          ? { ...previous, messages: merge(previous.messages, latest.messages) } : latest);
      } else setError(result.error ?? "Could not refresh messages.");
    } catch {
      if (request === refreshId.current) setError("Could not refresh messages.");
    }
  }, [id]);
  const onChange = useCallback(() => { void refresh(); }, [refresh]);
  const live = useLiveChannel(`/api/connections/${id}/realtime`, "connection-changed", !closed, onChange);

  async function loadOlder() {
    const first = feed.messages[0];
    if (!first) return;
    try {
      const result = await loadPrivateMessages(id, { timestamp: first.created_at, id: first.id });
      if (result.unavailable) {
        ++refreshId.current;
        setClosed(true);
        setFeed({ messages: [], hasOlder: false });
      } else if (result.feed) {
        const older = result.feed;
        setFeed((previous) => ({ messages: merge(previous.messages, older.messages), hasOlder: older.hasOlder }));
      } else return result.error ?? "Could not load earlier messages.";
    } catch {
      return "Could not load earlier messages.";
    }
  }

  if (closed) return <div className="space-y-3 rounded-2xl border border-border bg-card p-5" role="status">
    <p className="text-muted">This conversation is no longer available.</p>
    <Link className="font-semibold text-primary underline" href="/dashboard/connections">Back to Connections</Link>
  </div>;

  return <div className="min-w-0 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
      <span role="status">{live.status === "live" ? "Live updates connected" : live.status === "connecting" ? "Connecting live updates…" : "Live updates paused"}</span>
      {(error || live.status === "paused") && <Button type="button" variant="ghost" onClick={live.reconnect}>Refresh and reconnect</Button>}
    </div>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <ChatFeed isPrivate contextId={id} onReported={() => { void refresh(); }} messages={feed.messages} hasOlder={feed.hasOlder} canPost open
      refresh={refresh} loadOlder={loadOlder} send={(body, requestId) => sendPrivateMessage({ id, body, requestId })} />
  </div>;
}
