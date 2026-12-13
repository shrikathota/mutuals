"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setAiConsent } from "@/lib/ai/tasha-actions";

export function AiConsentSettings({ tasha, meeting }: { tasha: boolean; meeting: boolean }) {
  const [active, setActive] = useState({ tasha_gemini: tasha, meeting_gemini: meeting });
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState("");
  const options = [{ key: "tasha_gemini", title: "Tasha chat" }, { key: "meeting_gemini", title: "Meeting suggestion rankings" }] as const;
  return <section className="space-y-2 rounded-3xl border border-border bg-card p-6">
    <h2 className="text-2xl">Optional Gemini features</h2>
    <p className="text-sm text-muted">Manage Table Host sharing separately in your profile sharing preferences.</p>
    {options.map(({ key, title }) => <div key={key} className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm">{title} · {active[key] ? "Allowed" : "Off"}</p>
      {active[key] && <Button variant="outline" disabled={pending} onClick={() => start(async () => {
        try {
          const result = await setAiConsent(key, false);
          if (result.granted === false) {
            setActive((previous) => ({ ...previous, [key]: false }));
            setNotice(title + " consent withdrawn.");
          } else setNotice(result.error ?? "Could not withdraw consent.");
        } catch { setNotice("Could not withdraw consent. Try again."); }
      })}>Withdraw {title.toLowerCase()} consent</Button>}
    </div>)}
    <Link href="/dashboard/tasha" className="inline-block text-sm font-semibold text-primary underline">Manage Tasha history</Link>
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </section>;
}
