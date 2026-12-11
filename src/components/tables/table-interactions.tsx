"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChatFeed } from "@/components/chat/chat-feed";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { useTableLive } from "@/hooks/use-table-live";
import type { HostCopy } from "@/lib/ai/host-plan";
import { loadOlderTableMessages, loadTableState, sendTableChat } from "@/lib/table/actions";
import type { TableActivityState, TableChatMessage } from "@/types/database";
import { ActivityPanel } from "./activity-panel";

type Feed = { messages: TableChatMessage[]; hasOlder: boolean };

function mergeMessages(a: TableChatMessage[], b: TableChatMessage[]) {
  const merged = new Map([...a, ...b].map((message) => [message.id, message]));
  return [...merged.values()].sort((left, right) => left.created_at.localeCompare(right.created_at) || left.id.localeCompare(right.id));
}

export function TableInteractions({ id, initial, host, open, nextBoundary, initialFeed }: {
  id: string; initial: TableActivityState; host: HostCopy; open: boolean; nextBoundary: number | null; initialFeed?: Feed;
}) {
  const router = useRouter();
  const chat = Boolean(initialFeed);
  const [state, setState] = useState(initial);
  const [feed, setFeed] = useState<Feed>(initialFeed ?? { messages: [], hasOlder: false });
  const [error, setError] = useState("");
  const requests = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++requests.current;
    try {
      const result = await loadTableState(id, chat);
      if (request !== requests.current) return;
      if (result.error || !result.activity) {
        setError(result.error ?? "Could not refresh this Table.");
        return;
      }
      setError("");
      setState(result.activity);
      if (result.feed) {
        const latest = result.feed.messages;
        const latestHasOlder = result.feed.hasOlder;
        setFeed((previous) => {
          if (!latest.some(({ id }) => previous.messages.some((message) => message.id === id))) {
            return { messages: latest, hasOlder: latestHasOlder };
          }
          return { ...previous, messages: mergeMessages(previous.messages, latest) };
        });
      }
    } catch {
      if (request === requests.current) setError("Could not refresh this Table.");
    }
  }, [id, chat]);

  const onChange = useCallback(() => { void refresh(); }, [refresh]);
  const live = useTableLive(id, open, onChange);

  useEffect(() => {
    if (nextBoundary === null) return;
    const timeout = window.setTimeout(() => router.refresh(), Math.max(1000, nextBoundary - Date.now() + 750));
    return () => window.clearTimeout(timeout);
  }, [nextBoundary, router]);

  async function loadOlder() {
    const first = feed.messages[0];
    if (!first) return undefined;
    try {
      const result = await loadOlderTableMessages(id, { timestamp: first.created_at, id: first.id });
      if ("error" in result) return result.error;
      const older = result.messages;
      setFeed((previous) => ({ messages: mergeMessages(older, previous.messages), hasOlder: result.hasOlder }));
    } catch {
      return "Could not load earlier messages.";
    }
  }

  return <div className="min-w-0 space-y-3">
    {live.status !== "closed" && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
      <span role="status">{live.status === "live" ? "Live updates connected" : live.status === "connecting" ? "Connecting live updates…" : "Live updates paused"}</span>
      {live.status === "paused" && <Button type="button" variant="ghost" onClick={live.reconnect}>Refresh and reconnect</Button>}
    </div>}
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <div className={chat ? "grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]" : ""}>
      {chat && <ChatFeed contextId={id} onReported={() => router.refresh()} messages={feed.messages} canPost={state.can_participate} send={(body) => sendTableChat({ id, body })}
        open={open} hasOlder={feed.hasOlder} loadOlder={loadOlder} refresh={refresh} />}
      <ActivityPanel id={id} host={host} state={state} chat={chat} refresh={refresh} />
    </div>
  </div>;
}
