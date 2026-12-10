"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { z } from "zod";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const connectionSchema = z.object({ topic: z.string(), token: z.string(), expiresAt: z.number().optional() });
type ConnectionStatus = "connecting" | "live" | "paused" | "closed";

export function useTableLive(id: string, enabled: boolean, onChange: () => void) {
  return useLiveChannel(`/api/tables/${id}/realtime`, "table-changed", enabled, onChange);
}

export function useLiveChannel(endpoint: string, event: string, enabled: boolean, onChange: () => void) {
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const client = createSupabaseBrowserClient();
    const controller = new AbortController();
    let channel: RealtimeChannel | undefined;
    let renewal: number | undefined;
    let reconcile: number | undefined;

    function signal() {
      window.clearTimeout(reconcile);
      reconcile = window.setTimeout(onChange, 140);
    }

    async function connect() {
      try {
        if (!client) throw new Error("Missing Realtime configuration");
        const result = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        if (!result.ok) throw new Error("No authorization for this channel");
        const { topic, token, expiresAt } = connectionSchema.parse(await result.json());
        if (controller.signal.aborted) return;
        await client.realtime.setAuth(token);
        if (controller.signal.aborted) return;
        if (!channel) {
          channel = client.channel(topic, { config: { private: true } })
            .on("broadcast", { event }, signal)
            .subscribe((state) => {
              if (controller.signal.aborted) return;
              setStatus(state === "SUBSCRIBED" ? "live" : "paused");
              if (state === "SUBSCRIBED") signal();
            });
        }
        const delay = expiresAt ? Math.max(15_000, expiresAt * 1000 - Date.now() - 60_000) : 240_000;
        renewal = window.setTimeout(() => void connect(), delay);
      } catch {
        if (!controller.signal.aborted) {
          if (client && channel) void client.removeChannel(channel);
          channel = undefined;
          setStatus("paused");
        }
      }
    }

    function reconcileVisibleTab() {
      if (document.visibilityState === "visible") signal();
    }
    document.addEventListener("visibilitychange", reconcileVisibleTab);
    void connect();
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", reconcileVisibleTab);
      window.clearTimeout(renewal);
      window.clearTimeout(reconcile);
      if (client && channel) void client.removeChannel(channel);
    };
  }, [endpoint, event, enabled, onChange, attempt]);

  return {
    status: enabled ? status : "closed",
    reconnect() {
      setStatus("connecting");
      setAttempt((value) => value + 1);
      onChange();
    },
  };
}
