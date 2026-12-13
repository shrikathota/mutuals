"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Copy, MessageCircle, Plus, Send, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tashaEvent, tashaUnavailable } from "@/lib/ai/tasha-schema";
import { manageTasha } from "@/lib/ai/tasha-actions";
import { setAiConsent } from "@/lib/ai/consent-client";

const suggestions = ["Help me start a conversation", "Give me a clever pickup line", "Suggest a first-date idea",
  "Help me make new friends", "What should I say next?", "Surprise me with a fun question"];
type Message = { id: string; request_id: string; role: "user" | "assistant"; body: string };
type Turn = { requestId: string; message: string };

export function TashaAvatar() {
  return <svg viewBox="0 0 72 72" aria-hidden="true" className="size-14 shrink-0">
    <circle cx="36" cy="36" r="35" fill="#E6B86A" />
    <path d="M13 57c4-12 15-16 23-16s19 4 23 16a34 34 0 0 1-46 0" fill="#263D32" />
    <path d="M19 34c-2-9 4-20 16-21 12-1 20 8 20 20l-2 13H20z" fill="#263D32" />
    <path d="M24 32c7 0 14-5 17-10 2 5 5 7 9 8v7a13 13 0 0 1-26 0z" fill="#F8F5EE" />
    <path d="M31 34h.1m11 0h.1m-8 6c2 2 4 2 6 0" fill="none" stroke="#263D32" strokeWidth="2" strokeLinecap="round" />
    <circle cx="53" cy="38" r="3" fill="#C97958" />
  </svg>;
}

export function TashaChat({ selected, conversations, initial, consent, historyError }: {
  selected?: string; conversations: { id: string; title: string }[]; initial: Message[]; consent: boolean; historyError: boolean;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [draft, setDraft] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState(false);
  const [allowed, setAllowed] = useState(consent);
  const [note, setNote] = useState(historyError ? "Could not load chat history. Refresh to try again." : "");
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(conversations.find(({ id }) => id === selected)?.title ?? "");
  const lastUser = initial.at(-1);
  const [retry, setRetry] = useState<Turn | null>(lastUser?.role === "user" ? { requestId: lastUser.request_id, message: lastUser.body } : null);
  const controller = useRef<AbortController | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    const element = panel.current;
    if (element && stick.current) element.scrollTop = element.scrollHeight;
  }, [messages, answer, busy]);

  async function command(input: Parameters<typeof manageTasha>[0], navigate = false) {
    setWorking(true);
    setNote("");
    try {
      const result = await manageTasha(input);
      if (result.error) setNote(result.error);
      else if (navigate) router.replace("/dashboard/tasha");
      else if (result.id && typeof input === "object" && input !== null && "operation" in input && input.operation === "create") {
        router.push("/dashboard/tasha?chat=" + result.id);
      } else {
        setRenaming(false);
        router.refresh();
      }
    } catch { setNote("Could not update your conversations. Try again."); }
    finally { setWorking(false); }
  }

  async function changeConsent(decision: boolean) {
    setWorking(true);
    setNote("");
    const result = await setAiConsent("tasha_gemini", decision);
    if ("error" in result) setNote(result.error);
    else {
      setAllowed(result.granted);
      if (!result.granted) {
        controller.current?.abort("consent withdrawn");
        setNote("Tasha consent withdrawn.");
      }
      router.refresh();
    }
    setWorking(false);
  }

  async function send(turn: Turn) {
    if (!selected || !allowed || controller.current || !turn.message.trim()) return;
    const signal = new AbortController();
    controller.current = signal;
    setBusy(true);
    setDraft("");
    setNote("");
    setAnswer("");
    setRetry(null);
    setMessages((previous) => previous.some(({ request_id }) => request_id === turn.requestId) ? previous :
      [...previous, { role: "user", id: turn.requestId, request_id: turn.requestId, body: turn.message }]);
    try {
      const response = await fetch("/api/tasha", { method: "POST", signal: signal.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...turn, conversation: selected }) });
      if (!response.ok || !response.body) {
        const value = await response.json().catch(() => null);
        setNote(typeof value?.error === "string" ? value.error : tashaUnavailable);
        setRetry(turn);
        return;
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let full = "";
      let completed = false;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const event = tashaEvent.parse(JSON.parse(line));
          if (event.type === "error") {
            setNote(event.text);
            setRetry(turn);
            return;
          }
          if (event.type === "done") completed = true;
          if (event.type === "text") {
            full += event.text;
            setAnswer(full);
          }
        }
      }
      if (!completed) throw new Error("interrupted");
      setMessages((previous) => [...previous, { id: turn.requestId + "-assistant", request_id: turn.requestId, role: "assistant", body: full }]);
      router.refresh();
    } catch {
      if (signal.signal.reason === "consent withdrawn") return;
      setNote(signal.signal.aborted ? "Reply stopped. You can retry this message." : tashaUnavailable);
      setRetry(turn);
    } finally {
      setAnswer("");
      setBusy(false);
      controller.current = null;
      composer.current?.focus();
    }
  }

  function submit() {
    const message = draft.trim();
    if (message && !busy && !working) void send({ requestId: crypto.randomUUID(), message });
  }

  return <section className="space-y-5">
    <header className="flex items-center gap-4">
      <TashaAvatar />
      <div><p className="text-sm font-semibold text-muted">Private AI assistant</p><h1 className="text-4xl">Tasha</h1></div>
    </header>
    {!allowed && <div className="rounded-3xl border border-border bg-card p-5">
      <h2 className="text-xl">Before you chat</h2>
      <p className="my-3 text-sm text-muted">Google’s Gemini service processes the messages you send to Tasha and limited context from this chat. Only share what you’re comfortable sending. You can withdraw consent and delete your history here.</p>
      <Button disabled={working} onClick={() => changeConsent(true)}>Allow Gemini and continue</Button>
    </div>}
    <div className="grid min-w-0 gap-4 lg:grid-cols-[12rem_minmax(0,1fr)]">
      <aside aria-label="Conversation history" className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-lg">Your chats</h2>
        <Button disabled={!allowed || working || busy} variant="outline" onClick={() => command({ operation: "create" })}><Plus /> New conversation</Button>
        <ul className="max-h-40 space-y-2 overflow-auto">
          {conversations.map(({ id, title }) => <li key={id}>
            <Link href={"/dashboard/tasha?chat=" + id} aria-current={selected === id ? "page" : undefined}
              className="block wrap-break-word rounded-lg px-2 py-1 text-sm hover:bg-secondary aria-[current=page]:bg-secondary">{title}</Link>
          </li>)}
        </ul>
        {conversations.length > 0 && <Button variant="ghost" disabled={working || busy} onClick={() => {
          if (window.confirm("Delete every Tasha conversation? This cannot be undone.")) void command({ operation: "clear" }, true);
        }}><Trash2 /> Clear history</Button>}
        {allowed && <Button variant="ghost" disabled={working} onClick={() => changeConsent(false)}>Withdraw AI consent</Button>}
      </aside>
      <div className="min-w-0 space-y-3 rounded-3xl border border-border bg-card p-4 sm:p-5">
        {selected && <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
          {renaming ? <form className="flex flex-wrap gap-2" onSubmit={(event) => {
            event.preventDefault();
            void command({ operation: "rename", target: selected, heading: title });
          }}><input aria-label="Conversation name" required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)}
            className="min-w-0 rounded-lg border border-border bg-background px-2" />
            <Button type="submit" disabled={working} variant="outline">Save name</Button>
            <Button type="button" variant="ghost" onClick={() => setRenaming(false)}>Cancel</Button>
          </form> : <Button variant="ghost" disabled={busy} onClick={() => setRenaming(true)}>Rename</Button>}
          <Button variant="ghost" disabled={working || busy} onClick={() => {
            if (window.confirm("Delete this conversation?")) void command({ operation: "delete", target: selected }, true);
          }}>Delete chat</Button>
        </div>}
        {messages.length === 0 && !busy && <div className="space-y-3 py-4">
          <div className="flex items-center gap-2 text-primary"><MessageCircle aria-hidden="true" className="size-5" /><h2 className="text-xl">Hey, I’m Tasha.</h2></div>
          <p>Need an opening line, a weekend idea, or someone to help untangle a reply?</p>
          {selected ? <div className="flex flex-wrap gap-2">{suggestions.map((prompt) => <Button key={prompt} variant="outline" disabled={!allowed}
            onClick={() => { setDraft(prompt); composer.current?.focus(); }}>{prompt}</Button>)}</div>
            : <p className="text-sm text-muted">Start a new conversation when you’re ready.</p>}
        </div>}
        {(messages.length > 0 || busy) && <div ref={panel} tabIndex={0} aria-label="Chat messages" onScroll={(event) => {
          const element = event.currentTarget;
          stick.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
        }} className="max-h-[52vh] space-y-3 overflow-auto py-2">
          {messages.map((message) => <article key={message.id} className={message.role === "user"
            ? "ml-auto max-w-[90%] rounded-2xl bg-secondary p-3" : "mr-auto max-w-[95%] rounded-2xl border border-border bg-background p-3"}>
            <p className="text-xs font-semibold text-muted">{message.role === "user" ? "You" : "Tasha"}</p>
            <p className="mt-1 wrap-break-word whitespace-pre-wrap">{message.body}</p>
            {message.role === "assistant" && <Button variant="ghost" className="px-3" onClick={async () => {
              try { await navigator.clipboard.writeText(message.body); setNote("Copied response."); }
              catch { setNote("Could not copy the response."); }
            }}><Copy /> Copy</Button>}
          </article>)}
          {busy && <p className="mr-auto max-w-[95%] wrap-break-word whitespace-pre-wrap rounded-2xl bg-background p-3">{answer || "Tasha is typing…"}</p>}
        </div>}
        {busy && <span className="sr-only" role="status">Tasha is preparing a response.</span>}
        {note && <p role="status" className="rounded-xl bg-secondary p-3 text-sm">{note}</p>}
        {retry && !busy && <Button variant="outline" disabled={!allowed || working} onClick={() => send(retry)}>Retry last message</Button>}
        {selected && <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); submit(); }}>
          <label htmlFor="tasha-message" className="text-sm font-semibold">Message Tasha</label>
          <textarea ref={composer} id="tasha-message" rows={3} maxLength={2000} value={draft} disabled={!allowed || busy || working}
            onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); }
            }} className="w-full rounded-xl border border-border bg-background p-3" />
          {busy ? <Button type="button" variant="outline" onClick={() => controller.current?.abort()}><Square /> Stop generating</Button>
            : <Button type="submit" disabled={!allowed || working || !draft.trim()}><Send /> Send</Button>}
        </form>}
      </div>
    </div>
  </section>;
}
