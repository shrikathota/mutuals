"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { MessageCircle, Send, Sparkles } from "lucide-react";
import { ReportControl } from "@/components/safety/report-control";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/states";
import type { TableChatMessage } from "@/types/database";

const messageTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});

export function ChatFeed({ contextId, messages, canPost, open, hasOlder, loadOlder, refresh, send, onReported, isPrivate = false }: {
  contextId: string; onReported: () => void;
  messages: TableChatMessage[]; canPost: boolean; open: boolean; hasOlder: boolean; isPrivate?: boolean;
  loadOlder: () => Promise<string | undefined>; refresh: () => Promise<void>;
  send: (body: string, requestId: string) => Promise<{ error?: string }>;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [olderError, setOlderError] = useState("");
  const [pending, start] = useTransition();
  const [olderPending, startOlder] = useTransition();
  const scroll = useRef<HTMLDivElement>(null);
  const stickToLatest = useRef(true);
  const savedScroll = useRef<{ height: number; top: number } | null>(null);
  const draftRequest = useRef<string | null>(null);

  useEffect(() => {
    const area = scroll.current;
    if (!area) return;
    if (savedScroll.current) {
      area.scrollTop = savedScroll.current.top + area.scrollHeight - savedScroll.current.height;
      savedScroll.current = null;
    } else if (stickToLatest.current) {
      area.scrollTop = area.scrollHeight;
    }
  }, [messages]);

  return <section className="min-w-0 rounded-3xl border border-border bg-card p-4 sm:p-6" aria-label={isPrivate ? "Private conversation" : "Group conversation"}>
    <div ref={scroll} tabIndex={0} aria-label="Scrollable messages" onScroll={() => {
      const area = scroll.current;
      if (area) stickToLatest.current = area.scrollHeight - area.scrollTop - area.clientHeight < 96;
    }} className="max-h-[32rem] min-h-52 overflow-y-auto pr-1 [overflow-anchor:none]">
      {hasOlder && <div className="mb-4 space-y-2 text-center">
        <Button type="button" variant="outline" disabled={olderPending} onClick={() => {
          setOlderError("");
          if (scroll.current) savedScroll.current = { height: scroll.current.scrollHeight, top: scroll.current.scrollTop };
          startOlder(async () => {
            const failure = await loadOlder();
            if (failure) {
              savedScroll.current = null;
              setOlderError(failure);
            }
          });
        }}>{olderPending ? "Loading earlier messages…" : "Load earlier messages"}</Button>
        {olderError && <ErrorMessage>{olderError}</ErrorMessage>}
      </div>}
      {messages.length ? <ol className="space-y-3" aria-label={isPrivate ? "Private messages" : "Table messages"} aria-live="polite" aria-relevant="additions">
        {messages.map((message) => {
          const suggestion = isPrivate ? /^(What do you think of [^\r\n]+\?) (\/dashboard\/experiences\/(?:restaurants\/)?[0-9a-f-]{36})$/i.exec(message.body) : null;
          const time = <time className="text-xs text-muted" dateTime={message.created_at} title="India Standard Time">{messageTime.format(new Date(message.created_at))}</time>;
          if (message.kind === "system") return <li key={message.id} className="space-y-1 rounded-xl bg-background px-3 py-2 text-center text-sm text-muted">
            <p><span className="font-semibold">Mutuals update.</span> {message.body}</p>{time}
          </li>;
          return <li key={message.id} className={`flex gap-2 ${message.is_self ? "flex-row-reverse" : ""}`}>
            <span className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold text-primary ${message.kind === "host" ? "bg-honey/60" : "bg-secondary"}`} aria-hidden="true">
              {message.kind === "host" ? <Sparkles className="size-4" /> : Array.from(message.author.trim())[0]?.toUpperCase() ?? "M"}
            </span>
            <div className={`min-w-0 max-w-[85%] rounded-2xl p-3 ${message.kind === "host" ? "border border-honey bg-[#f5ecdb]" : message.is_self ? "bg-secondary" : "border border-border bg-background"}`}>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="break-all text-xs font-semibold text-primary">{message.is_self ? "You" : message.author}</p>
                {message.kind === "host" && <span className="rounded-full bg-honey/50 px-2 py-0.5 text-xs text-primary">AI Host</span>}
                {!isPrivate && message.kind === "member" && !message.is_self && <span className="text-xs text-muted">Member</span>}
                {time}
              </div>
              <p className="mt-1 whitespace-pre-wrap wrap-break-word">{suggestion ? <>{suggestion[1]} <Link className="font-semibold underline" href={suggestion[2]}>View suggestion</Link></> : message.body}</p>
              {message.kind === "member" && !message.is_self && <ReportControl
                target={{ scope: isPrivate ? "connection" : "table", id: contextId, message: message.id }}
                label="Report message" onReported={onReported} />}
            </div>
          </li>;
        })}
      </ol> : <div className="py-6 text-sm text-muted">
        <MessageCircle className="mb-2 size-5 text-primary" aria-hidden="true" />
        {canPost ? isPrivate ? "Start whenever you’re ready. A simple hello is plenty." : "The conversation is quiet. Say hello or try today’s prompt." : "There are no messages to show."}
      </div>}
    </div>
    {canPost ? <form id="chat-composer" method="post" className="mt-5 space-y-3 border-t border-border pt-4" onSubmit={(event) => {
      event.preventDefault();
      setError("");
      start(async () => {
        try {
          if (isPrivate) draftRequest.current ??= crypto.randomUUID();
          const result = await send(text, draftRequest.current ?? "");
          if (result.error) setError(result.error);
          else {
            draftRequest.current = null;
            setText("");
            stickToLatest.current = true;
          }
          await refresh();
        } catch {
          setError("Your message couldn’t be sent. Try again.");
        }
      });
    }}>
      <label htmlFor="table-message" className="text-sm font-semibold">{isPrivate ? "Write a private message" : "Message your Table"}</label>
      <textarea id="table-message" maxLength={2000} rows={2} required value={text} disabled={pending}
        onChange={(event) => { draftRequest.current = null; setText(event.target.value); }} className="w-full rounded-xl border border-border bg-background p-3" />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Button type="submit" disabled={pending || !text.trim()}><Send aria-hidden="true" /> {pending ? "Sending…" : "Send"}</Button>
    </form> : <p className="mt-4 border-t border-border pt-3 text-sm text-muted">{open
      ? "Your access to post in this group is restricted." : "Group chat is read-only outside the five-day window."}</p>}
  </section>;
}
