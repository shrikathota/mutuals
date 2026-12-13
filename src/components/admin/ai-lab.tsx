"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { changeAiScenario, testGeminiConnection } from "@/lib/ai/lab-actions";
import type { DemoScenario } from "@/types/database";
import type { HostSource } from "@/lib/ai/host-plan";

const ist = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export function AiLab({ last, configured, model, tashaModel, scenarios, hosts }: {
  last: { last_success: string | null; latency_ms: number | null }; configured: boolean; model: string; tashaModel: string;
  scenarios: DemoScenario[]; hosts: { table_id: string; source: HostSource | null; day: number | null }[];
}) {
  const [status, setStatus] = useState("");
  const [pending, start] = useTransition();
  function run(command: Parameters<typeof changeAiScenario>[0]) {
    start(async () => {
      try {
        const result = await changeAiScenario(command);
        setStatus(result.error ?? result.message ?? "");
      } catch { setStatus("Could not update this demo. Try again."); }
    });
  }
  return <div className="space-y-5">
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-2xl">Gemini diagnostics</h2>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold">Configured</dt><dd>{configured ? "Yes" : "No"}</dd></div>
        <div><dt className="font-semibold">Host and meeting model</dt><dd className="break-all">{model || "Unset"}</dd></div>
        <div><dt className="font-semibold">Tasha model</dt><dd className="break-all">{tashaModel || "Unset"}</dd></div>
        <div><dt className="font-semibold">Last live success</dt><dd>{last.last_success ? ist.format(new Date(last.last_success)) + " IST" : "No successful test recorded"}</dd></div>
        <div><dt className="font-semibold">Last successful response latency</dt><dd>{last.latency_ms === null ? "Unavailable" : last.latency_ms + " ms"}</dd></div>
      </dl>
      <Button disabled={pending} onClick={() => start(async () => {
        try {
          const result = await testGeminiConnection();
          setStatus(result.status + (result.latency === undefined ? "" : " · " + result.latency + " ms"));
        } catch { setStatus("Could not run provider diagnostics."); }
      })}>Test Gemini connection</Button>
    </section>
    <p role="status" className="text-sm font-semibold text-primary">{pending ? "Working…" : status}</p>
    <section className="space-y-4">
      <h2 className="text-2xl">Synthetic Table Host</h2>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={pending} onClick={() => run({ operation: "create", city: "bengaluru" })}>Prepare Bengaluru Table</Button>
        <Button variant="outline" disabled={pending} onClick={() => run({ operation: "create", city: "chennai" })}>Prepare Chennai Table</Button>
      </div>
      {scenarios.map((scenario) => {
        const host = hosts.find(({ table_id }) => table_id === scenario.id);
        return <article key={scenario.id} className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h3 className="text-xl capitalize">{scenario.market}</h3>
          <p className="text-sm text-muted">Synthetic Table · {host?.day ? "Day " + host.day + " of 5" : scenario.phase} ·
            {" "}{host?.source === "gemini" ? "Cached Gemini-selected plan" : host?.source === "fallback" ? "Deterministic fallback plan" : "Host plan pending"}</p>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((day) => <Button key={day} variant="outline" disabled={pending}
              onClick={() => run({ operation: "day", id: scenario.id, day })}>Day {day}</Button>)}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={pending} onClick={() => run({ operation: "regenerate", id: scenario.id, fallback: false })}>Regenerate welcome and activities</Button>
            <Button variant="outline" disabled={pending} onClick={() => run({ operation: "regenerate", id: scenario.id, fallback: true })}>Test fallback</Button>
            <Button variant="ghost" disabled={pending} onClick={() => {
              if (window.confirm("Reset this synthetic Table and its demo connections?")) run({ operation: "reset", id: scenario.id });
            }}>Reset scenario</Button>
          </div>
          <p className="text-sm text-muted">Use a seeded member session to <Link className="underline" href={"/dashboard/table/" + scenario.id + "/chat"}>open normal group chat</Link>. On Day 4, vote once and check the tally in a second session. On Day 5, open connection requests.</p>
        </article>;
      })}
    </section>
    <section className="space-y-2 rounded-2xl border border-border bg-secondary p-5">
      <h2 className="text-xl">Member AI walkthroughs</h2>
      <p>Use a demo member session to <Link className="underline" href="/dashboard/tasha">open Tasha</Link>, opt in and send a fictional prompt. Accept a Day 5 request in a second member session to test the meeting planner and simulated checkout.</p>
      <Link className="font-semibold underline" href="/demo">Open evaluator scenarios</Link>
    </section>
  </div>;
}
