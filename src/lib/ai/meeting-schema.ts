import { z } from "zod";

export const meetingPreferences = z.strictObject({
  city: z.string().trim().min(1).max(70).regex(/^[\p{L}\p{M} .'-]+$/u),
  area: z.string().trim().max(70).regex(/^[\p{L}\p{M}\d .'-]*$/u).default(""),
  activity: z.enum(["any", "coffee", "food", "activities", "casual"]).default("any"),
  intent: z.enum(["neutral", "first date", "platonic meetup"]).default("neutral"),
  budget: z.enum(["any", "budget"]).default("any"),
  timing: z.enum(["any", "weekend"]).default("any"),
});
export type MeetingPreferences = z.infer<typeof meetingPreferences>;

export type MeetingItem = {
  id: string; kind: "experience" | "cafe" | "restaurant"; title: string; category: string; city: string;
  locality: string | null; starts_at: string | null; price_paise: number; is_demo: boolean;
};

const istDay = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" });
export function shortlist(items: MeetingItem[], preferences: MeetingPreferences) {
  const area = preferences.area.toLowerCase();
  return items.filter((item) => {
    if (area && !item.locality?.toLowerCase().includes(area)) return false;
    if (preferences.budget === "budget" && item.price_paise > (item.kind === "experience" ? 29900 : 120000)) return false;
    if (preferences.timing === "weekend" && item.starts_at && !["Sat", "Sun"].includes(istDay.format(new Date(item.starts_at)))) return false;
    if (preferences.activity === "coffee") return item.kind === "cafe" || /coffee/i.test(item.category);
    if (preferences.activity === "food") return item.kind === "restaurant" || item.kind === "cafe";
    if (preferences.activity === "activities") return item.kind === "experience";
    return true;
  }).sort((a, b) => {
    const priority = (item: MeetingItem) => preferences.activity === "casual" && item.kind === "cafe" ? 0 : 1;
    return priority(a) - priority(b) || a.price_paise - b.price_paise || a.title.localeCompare(b.title, "en") || a.id.localeCompare(b.id);
  });
}

export function candidateOrder(value: unknown, count: number) {
  return z.array(z.number().int().min(1).max(count)).length(count).refine(
    (items) => new Set(items).size === count).safeParse(value);
}

export function meetingDetail(item: MeetingItem) {
  return item.kind === "experience" ? "/dashboard/experiences/" + item.id : "/dashboard/experiences/restaurants/" + item.id;
}

export function meetingReason(item: MeetingItem, intent: MeetingPreferences["intent"]) {
  if (item.kind === "experience") return "A shared activity gives you something to talk about as you get to know each other.";
  if (item.kind === "cafe") return intent === "first date" ? "Coffee keeps a first date easy to plan." : "A coffee break gives you time to talk at your own pace.";
  return "Sharing a meal leaves time for an unhurried conversation.";
}
