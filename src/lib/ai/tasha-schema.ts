import { z } from "zod";

export const tashaInput = z.strictObject({
  conversation: z.uuid(),
  requestId: z.uuid(),
  message: z.string().trim().min(1).max(2000),
});

export const tashaClaim = z.discriminatedUnion("status", [
  z.object({ status: z.literal("running"), lease: z.uuid(),
    history: z.array(z.object({ user: z.string(), assistant: z.string() })).max(6) }),
  z.object({ status: z.literal("completed"), body: z.string() }),
  z.object({ status: z.enum(["denied", "invalid", "busy", "limited", "full"]) }),
]);

export const tashaEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("done") }),
  z.object({ type: z.literal("error"), text: z.string() }),
]);

export const tashaUnavailable = "Tasha is unavailable right now. You can retry in a moment.";

export function assistantContext(history: { user: string; assistant: string }[], current: string) {
  return [...history.slice(-6).flatMap((turn) => [
    { role: "user", parts: [{ text: turn.user.slice(0, 1200) }] },
    { role: "model", parts: [{ text: turn.assistant.slice(0, 1600) }] },
  ]), { role: "user", parts: [{ text: current }] }];
}

export function aiLimit(value: string | undefined, defaultValue: number, min: number, max: number) {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max ? number : defaultValue;
}

type ReplyChunk = { text?: string; candidates?: { finishReason?: string }[]; promptFeedback?: { blockReason?: string } };

export class TashaRefusal extends Error {}

export async function readTashaReply(chunks: AsyncIterable<ReplyChunk>, signal: AbortSignal, emit: (text: string) => void) {
  let answer = "";
  for await (const chunk of chunks) {
    signal.throwIfAborted();
    const reason = chunk.candidates?.[0]?.finishReason;
    if (chunk.promptFeedback?.blockReason || (reason && !["STOP", "MAX_TOKENS", "FINISH_REASON_UNSPECIFIED"].includes(reason))) {
      throw new TashaRefusal();
    }
    const text = (chunk.text ?? "").slice(0, 8000 - answer.length);
    if (text) {
      answer += text;
      emit(text);
    }
  }
  signal.throwIfAborted();
  if (!answer.trim()) throw new Error("empty");
  return answer;
}
