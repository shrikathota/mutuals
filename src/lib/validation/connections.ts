import { z } from "zod";

export const privatePicks = z.object({
  id: z.uuid(),
  seats: z.array(z.number().int().min(1).max(6)).max(5).refine((seats) => new Set(seats).size === seats.length),
});

export const connectionAnswer = z.object({ id: z.uuid(), accept: z.boolean() });

export const privateMessage = z.object({
  id: z.uuid(),
  requestId: z.uuid(),
  body: z.string().trim().min(1).max(2000),
});

export const connectionSafety = z.discriminatedUnion("operation", [
  z.object({ id: z.uuid(), operation: z.literal("unmatch") }),
  z.object({ id: z.uuid(), operation: z.literal("block") }),
  z.object({ id: z.uuid(), operation: z.literal("report"), reason: z.string().trim().min(1).max(1000) }),
]);

export const privateFeedCursor = z.object({ timestamp: z.iso.datetime({ offset: true }), id: z.uuid() });
