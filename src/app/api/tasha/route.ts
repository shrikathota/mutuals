import { getVerifiedUser } from "@/lib/auth/account";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { aiLimit, assistantContext, readTashaReply, tashaClaim, tashaInput, TashaRefusal, tashaUnavailable, type tashaEvent } from "@/lib/ai/tasha-schema";
import { tashaProvider } from "@/lib/ai/tasha";
import type { z } from "zod";

export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const failure = (error: string, status: number) => Response.json({ error }, { status, headers });

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, "")) {
    return failure("Request origin is unavailable.", 403);
  }
  const current = await getVerifiedUser();
  if (!current) return failure("Sign in to chat with Tasha.", 401);
  const reader = request.body?.getReader();
  if (!reader) return failure("Enter a message of up to 2,000 characters.", 400);
  const decoder = new TextDecoder();
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      body += decoder.decode(value, { stream: true });
      if (body.length > 14000) {
        await reader.cancel();
        return failure("Message is too long.", 413);
      }
    }
    body += decoder.decode();
  } catch {
    return failure("Could not read this message.", 400);
  }
  let payload: unknown;
  try { payload = JSON.parse(body); } catch { return failure("Enter a valid message.", 400); }
  const input = tashaInput.safeParse(payload);
  if (!input.success) return failure("Enter a message of up to 2,000 characters.", 400);
  const { conversation, requestId, message } = input.data;
  const service = createSupabaseServiceClient();
  if (!service) return failure(tashaUnavailable, 503);
  const provider = tashaProvider();
  if (!provider) return failure("Live Gemini is not configured here. Try again when it’s available.", 503);
  const args = { actor: current.user.id, target: conversation, request_key: requestId };
  const claimed = await service.rpc("begin_tasha", {
    ...args, message, hourly_limit: aiLimit(process.env.TASHA_HOURLY_LIMIT, 20, 1, 120),
  });
  const claim = tashaClaim.safeParse(claimed.data);
  if (claimed.error || !claim.success) return failure(tashaUnavailable, 503);
  const state = claim.data;
  if (state.status === "denied") return failure("This conversation or its AI consent is unavailable.", 403);
  if (state.status === "invalid") return failure("Start a new message to change the original text.", 409);
  if (state.status === "busy") return failure("A reply is still in progress. Retry in a moment.", 409);
  if (state.status === "limited") return failure("You’ve reached the hourly chat limit. Try again later.", 429);
  if (state.status === "full") return failure("This conversation is full. Start a new one to keep chatting.", 409);

  const encoder = new TextEncoder();
  const abort = new AbortController();
  const signal = AbortSignal.any([request.signal, abort.signal, AbortSignal.timeout(provider.timeout)]);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: z.infer<typeof tashaEvent>) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        if (state.status === "completed") {
          send({ type: "text", text: state.body });
        } else if (state.status === "running") {
          const response = await provider.stream(assistantContext(state.history, message), signal);
          const answer = await readTashaReply(response, signal, (text) => send({ type: "text", text }));
          const saved = await service.rpc("finish_tasha", { ...args, token: state.lease, reply: answer });
          if (!saved.data) throw new Error("unavailable");
        }
        send({ type: "done" });
      } catch (error) {
        if (state.status === "running") await service.rpc("finish_tasha", { ...args, token: state.lease }).then(undefined, () => undefined);
        if (!abort.signal.aborted && !request.signal.aborted) {
          const status = typeof error === "object" && error && "status" in error ? error.status : null;
          const text = error instanceof TashaRefusal ? "Tasha couldn’t respond to that request. Try a different question."
            : status === 429 ? "Gemini’s request limit has been reached. Try again later." : tashaUnavailable;
          send({ type: "error", text });
        }
      } finally {
        if (!abort.signal.aborted) controller.close();
      }
    },
    cancel() { abort.abort(); },
  });
  return new Response(stream, { headers: { ...headers, "Content-Type": "application/x-ndjson; charset=utf-8", "X-Accel-Buffering": "no" } });
}
