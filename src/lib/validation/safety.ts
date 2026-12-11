import { z } from "zod";

export const reportCategories = {
  harassment: "Harassment", inappropriate: "Inappropriate content", impersonation: "Impersonation",
  spam: "Spam", underage: "Suspected underage account", other: "Other safety concerns",
};
export const moderationStatuses = { open: "Open", reviewing: "In review", resolved: "Resolved", dismissed: "Dismissed" };
export type ReportTarget = { scope: "table"; id: string; seat: number }
  | { scope: "table" | "connection"; id: string; message: string }
  | { scope: "connection"; id: string };
const id = z.uuid();
export const tableBlock = z.object({ id, seat: z.number().int().min(1).max(6) });
export const safetyReport = z.object({
  target: z.union([
    z.strictObject({ scope: z.literal("table"), id, seat: z.number().int().min(1).max(6) }),
    z.strictObject({ scope: z.enum(["table", "connection"]), id, message: id }),
    z.strictObject({ scope: z.literal("connection"), id }),
  ]),
  category: z.enum(Object.keys(reportCategories)), reason: z.string().trim().min(1).max(1000),
});
export const moderationUpdate = z.object({
  id, version: z.iso.datetime({ offset: true }), status: z.enum(Object.keys(moderationStatuses)), note: z.string().trim().max(1500),
}).refine(({ status, note }) => !["resolved", "dismissed"].includes(status) || note.length > 0);
