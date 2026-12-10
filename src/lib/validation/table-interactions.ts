import { z } from "zod";

export const tableMessageSchema = z.strictObject({ id: z.uuid(), body: z.string().trim().min(1).max(2000) });
export const feedCursorSchema = z.strictObject({ timestamp: z.iso.datetime({ offset: true }), id: z.uuid() });
export const tableActivityInput = z.strictObject({ id: z.uuid(), day: z.number().int().min(1).max(5) });
export const tableVoteInput = z.strictObject({ id: z.uuid(), poll: z.uuid(), option: z.number().int().min(1).max(8) });
