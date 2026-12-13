"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { BarChart3, BookOpen, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import type { HostCopy } from "@/lib/ai/host-plan";
import { markTableActivity, voteTablePoll } from "@/lib/table/actions";
import type { TableActivityState } from "@/types/database";

export function ActivityPanel({ id, host, state, chat, refresh }: {
  id: string; host: HostCopy; state: TableActivityState; chat: boolean; refresh: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const day = state.day;
  const activity = day ? host.activities[day - 1] : undefined;
  const completed = day !== null && state.completed_days.includes(day);
  const voteTotal = state.totals.reduce((sum, count) => sum + count, 0);
  const canVote = state.can_participate && state.my_vote === null;

  function complete(action: () => Promise<{ error?: string }>) {
    setError("");
    start(async () => {
      const result = await action();
      if (result.error) setError(result.error);
      await refresh();
    });
  }

  return <section className="space-y-5 rounded-3xl border border-border bg-card p-5 sm:p-6">
    <div className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-honey/40 text-primary"><Sparkles className="size-4" aria-hidden="true" /></span>
      <div><h2 className="text-2xl">AI Table Host</h2>{!chat && <p className="mt-2 text-sm leading-relaxed text-muted">{host.welcome}</p>}</div>
    </div>
    <div className="rounded-2xl bg-secondary p-4">
      <h3 className="text-sm font-semibold text-primary">Conversation starter</h3>
      <p className="mt-1 leading-relaxed">{host.starter}</p>
    </div>
    <div aria-labelledby="daily-activity">
      <h3 id="daily-activity" className="font-serif text-xl text-primary">Today’s activity</h3>
      {activity && day ? <div className="mt-2 space-y-3">
        <p className="text-xs font-semibold text-muted">Day {day} of 5</p>
        <p className="font-semibold text-primary">{activity.title}</p>
        <p>{activity.prompt}</p>
        <p className="text-sm leading-relaxed text-muted">{activity.instructions}</p>
        <div className="flex flex-wrap items-center gap-2">
          {completed ? <p className="flex items-center gap-1.5 text-sm font-semibold text-primary"><CheckCircle2 className="size-4" aria-hidden="true" /> Participated</p>
            : state.can_participate && <Button type="button" disabled={pending} variant="outline"
              onClick={() => complete(() => markTableActivity({ id, day }))}>Mark as participated</Button>}
          <Button asChild variant="ghost"><Link href={chat ? "#chat-composer" : `/dashboard/table/${id}/chat#chat-composer`}>{chat ? "Reply in chat" : "Open discussion"}</Link></Button>
        </div>
      </div> : <p className="mt-2 text-sm text-muted">Daily activities are available during the five-day window.</p>}
    </div>

    {state.poll_id && state.options && <form method="post" className="space-y-3 border-t border-border pt-4" onSubmit={(event) => {
      event.preventDefault();
      const choice = new FormData(event.currentTarget).get("option");
      if (typeof choice === "string" && state.poll_id) {
        const poll = state.poll_id;
        complete(() => voteTablePoll({ id, poll, option: Number(choice) }));
      }
    }}>
      <fieldset disabled={!canVote || pending} className="space-y-2">
        <legend className="pb-2 font-semibold text-primary"><BarChart3 className="mr-1 inline size-4" aria-hidden="true" /> {state.question}</legend>
        {state.options.map((option, index) => {
          const count = state.totals[index] ?? 0;
          const selected = state.my_vote === index + 1;
          return <label key={`${state.poll_id}:${index}`} className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-border p-2.5 text-sm">
            <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-honey/25" style={{ width: `${voteTotal ? count / voteTotal * 100 : 0}%` }} />
            <span className="relative flex items-center gap-2">
              {canVote && <input type="radio" required name="option" value={index + 1} className="accent-primary" />}
              {selected && <CheckCircle2 className="size-4 text-primary" aria-label="Your vote" />}
              {option}
            </span>
            <span className="relative shrink-0 text-xs font-medium text-muted">{count} {count === 1 ? "vote" : "votes"}</span>
          </label>;
        })}
      </fieldset>
      {canVote ? <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Cast vote"}</Button>
        : state.my_vote !== null && <p className="text-sm text-muted">Your vote is counted.</p>}
    </form>}
    {error && <ErrorMessage>{error}</ErrorMessage>}

    <details className="border-t border-border pt-4">
      <summary className="cursor-pointer text-sm font-semibold text-primary"><BookOpen aria-hidden="true" className="mr-1 inline size-4" /> See all five activities</summary>
      <ol className="mt-3 space-y-3">
        {host.activities.map((item, index) => <li key={item.title} className="rounded-xl border border-border p-3 text-sm">
          <p className="font-semibold text-primary">Day {index + 1} · {item.title}</p>
          {state.completed_days.includes(index + 1) && <p className="mt-1 text-xs font-semibold text-primary">Participated</p>}
          <p className="mt-1">{item.prompt}</p><p className="mt-1 text-muted">{item.instructions}</p>
        </li>)}
      </ol>
    </details>
  </section>;
}
