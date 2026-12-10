"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import { sendTableChat } from "@/lib/table/actions";
import type { TableChatMessage } from "@/types/database";

export function TableChat({ id, messages, canPost, open }: { id: string; messages: TableChatMessage[]; canPost: boolean; open: boolean }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [open, router]);

  return <section className="rounded-3xl border border-border bg-card p-5 sm:p-7">
    {messages.length ? <ol className="space-y-3" aria-label="Table messages">
      {messages.map((message) => <li key={message.id} className={message.is_self
        ? "ml-auto max-w-[85%] rounded-2xl bg-secondary p-3"
        : "max-w-[85%] rounded-2xl border border-border bg-background p-3"}>
        <p className="text-xs font-semibold text-primary">{message.is_self ? "You" : message.author}</p>
        <p className="mt-1 whitespace-pre-wrap wrap-break-word">{message.body}</p>
      </li>)}
    </ol> : <div className="py-6 text-sm text-muted">
      <MessageCircle className="mb-2 size-5 text-primary" aria-hidden="true" />
      {canPost ? "The conversation is quiet. Say hello or share one thing from your week." : "There are no messages to show."}
    </div>}
    {canPost ? <form method="post" className="mt-5 space-y-3 border-t border-border pt-4" onSubmit={(event) => {
      event.preventDefault();
      setError("");
      start(async () => {
        const result = await sendTableChat({ id, body: text });
        if (result.error) setError(result.error);
        else setText("");
      });
    }}>
      <label htmlFor="table-message" className="text-sm font-semibold">Message your Table</label>
      <textarea id="table-message" maxLength={2000} rows={3} required value={text} disabled={pending}
        onChange={(event) => setText(event.target.value)} className="w-full rounded-xl border border-border bg-background p-3" />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Button type="submit" disabled={pending || !text.trim()}><Send aria-hidden="true" /> {pending ? "Sending…" : "Send"}</Button>
    </form> : <p className="mt-4 border-t border-border pt-3 text-sm text-muted">{open
      ? "Your access to post in this group is restricted." : "Group chat is read-only outside the five-day window."}</p>}
  </section>;
}
