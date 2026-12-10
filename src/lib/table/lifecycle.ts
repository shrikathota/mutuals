import type { TableRow } from "@/types/database";

export const tableTimeline = [
  { title: "Take your seat", prompt: "What’s a small thing that made your week better?" },
  { title: "Break the ice", prompt: "Tell us about a place in your city you’d show a friend." },
  { title: "Find your rhythm", prompt: "Which weekend plan would you happily repeat every month?" },
  { title: "Go a little deeper", prompt: "What’s something you’re enjoying learning lately?" },
  { title: "Choose privately", prompt: "What did someone at this Table share that stayed with you?" },
] as const;

type Window = Pick<TableRow, "opens_at" | "closes_at" | "picks_open_at"> & { phase: TableRow["status"] };
type Timing = { phase: TableRow["status"]; day: number | null; target: string | null };

export function tableTiming(table: Window, now: number): Timing {
  const opens = Date.parse(table.opens_at);
  const picks = Date.parse(table.picks_open_at);
  const closes = Date.parse(table.closes_at);
  if (table.phase === "cancelled") return { phase: "cancelled", day: null, target: null };
  if (table.phase === "completed" || now >= closes) return { phase: "completed", day: null, target: null };
  if (now < opens) return { phase: "forming", day: null, target: table.opens_at };
  const day = Math.min(5, Math.floor((now - opens) / 86_400_000) + 1);
  if (now >= picks || table.phase === "picking") return { phase: "picking", day: 5, target: table.closes_at };
  return { phase: "active", day, target: table.closes_at };
}
