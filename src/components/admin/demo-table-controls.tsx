"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { changeAiScenario } from "@/lib/ai/lab-actions";
import type { HostSource } from "@/lib/ai/host-plan";

export type DemoHost = { table_id: string; source: HostSource | null; day: number | null };

export function DemoTableControls({ id, host }: { id: string; host?: DemoHost }) {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState("");
  function run(command: { operation: "day"; day: number } | { operation: "regenerate"; fallback: boolean } | { operation: "reset" }) {
    start(async () => {
      try {
        const result = await changeAiScenario({ ...command, id });
        setStatus(result.error ?? result.message ?? "");
      } catch { setStatus("Could not confirm the change. Refresh before trying again."); }
    });
  }
  return <div className="space-y-3">
    <p className="text-sm font-semibold text-primary">{host?.day ? "Day " + host.day + " of 5" : "Choose a day"} · {" "}
      {host?.source === "gemini" ? "Cached Gemini-selected plan" : host?.source === "fallback" ? "Deterministic fallback plan" : "Host plan pending"}</p>
    <div role="group" aria-label="Set Table day" className="flex flex-wrap gap-2">
      {[1, 2, 3, 4, 5].map((day) => <Button key={day} className="px-3" aria-pressed={day === host?.day}
        variant={day === host?.day ? "default" : "outline"} disabled={pending}
        onClick={() => run({ operation: "day", day })}>Day {day}</Button>)}
    </div>
    <p role="status" className="text-sm text-muted">{pending ? "Updating Table…" : status}</p>
    <details className="text-sm">
      <summary className="cursor-pointer font-semibold text-primary">Regenerate or reset</summary>
      <p className="my-3">Replacing the Host plan resets activities and votes. A full reset also clears this Table’s messages, requests, connections and reports. Reopen it from My Table afterwards.</p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} onClick={() => run({ operation: "regenerate", fallback: false })}>Regenerate welcome and activities</Button>
        <Button variant="outline" disabled={pending} onClick={() => run({ operation: "regenerate", fallback: true })}>Test fallback</Button>
        <Button variant="ghost" disabled={pending} onClick={() => {
          if (window.confirm("Reset this synthetic Table and clear its messages, requests and connections?")) run({ operation: "reset" });
        }}>Reset scenario</Button>
      </div>
    </details>
  </div>;
}
