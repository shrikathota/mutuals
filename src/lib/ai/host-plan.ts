import { z } from "zod";
import { interests } from "../validation/profile";

export const nameStyles = {
  chapters: "First Chapters", window: "The Open Window", corner: "The Sunday Corner",
  pause: "A Little Time Together", round: "Good Company", notes: "The Shared Notebook",
} as const;

const languages = ["English", "Hindi", "Kannada", "Tamil", "Telugu", "Malayalam", "Marathi", "Bengali",
  "Gujarati", "Punjabi", "Urdu", "Odia", "Assamese", "Konkani", "Nepali", "Sanskrit", "Tulu",
  "French", "Spanish", "German", "Japanese", "Korean", "Arabic", "Mandarin", "Portuguese"] as const;
const normalized = (label: string) => label.normalize("NFKC").trim().toLowerCase();
const activitiesByLabel = new Map(interests.map((label) => [normalized(label), label]));
const languagesByLabel = new Map(languages.map((label) => [normalized(label), label]));

export type HostOverlap = { kind: "activity" | "language"; label: string; member_count: number };
export type HostSource = "gemini" | "fallback";

export function approvedOverlaps(rows: readonly { kind: string; label: string; member_count: number }[]) {
  const approved: HostOverlap[] = [];
  const seen = new Set<string>();
  for (const { kind, label, member_count } of rows) {
    if ((kind !== "activity" && kind !== "language") || !Number.isInteger(member_count) || member_count < 2 || member_count > 6) continue;
    const canonical = (kind === "activity" ? activitiesByLabel : languagesByLabel).get(normalized(label));
    if (!canonical || seen.has(kind + canonical)) continue;
    approved.push({ kind, label: canonical, member_count });
    seen.add(kind + canonical);
  }
  return approved.slice(0, 3);
}

const activityStyles = ["quick", "story", "playful"] as const;

export const hostPlanSchema = z.strictObject({
  name: z.enum(Object.keys(nameStyles) as (keyof typeof nameStyles)[]),
  welcome: z.enum(["warm", "casual", "curious"]),
  explanation: z.enum(["starting_point", "shared_routine", "conversation"]),
  evidence: z.array(z.number().int().min(1).max(3)).max(3),
  starter: z.enum(["first_memory", "give_a_tip", "teach_a_friend"]),
  activities: z.array(z.enum(activityStyles)).length(5),
  poll: z.enum(["weekend", "group_format", "none"]),
});
export type HostPlan = z.infer<typeof hostPlanSchema>;

export const pollLibrary = {
  weekend: { question: "Which small-group plan sounds best for this Table?",
    options: ["Coffee or tea", "A book or games meet-up", "A short outdoor walk", "A low-key online catch-up"] },
  group_format: { question: "What would make a group plan easiest to join?",
    options: ["A short daytime hangout", "A relaxed evening", "Something outdoors", "An online option"] },
};

export const dailyLibrary = [
  {
    title: "Break the ice",
    quick: { prompt: "What tiny hill are you willing to defend?", instructions: "Say hello, then share a harmless unpopular opinion. Everyone is welcome to join or pass." },
    story: { prompt: "Two truths and a lie: can the Table guess yours?", instructions: "Introduce yourself and share three light facts, one invented. Guess someone else’s before revealing yours." },
    playful: { prompt: "If your week came with a theme song, what would it be?", instructions: "Share a song, a made-up title, or a sound effect to introduce yourself. Jump in whenever you’re ready." },
  },
  {
    title: "Discover common ground",
    quick: { prompt: "What’s one recommendation you’d trade with this group?", instructions: "Give one recommendation and tell us why you’d pass it on." },
    story: { prompt: "How did you get into something you enjoy doing?", instructions: "Tell us how you started. Invite a member to share how they got into their own interest." },
    playful: { prompt: "Build a three-stop weekend using ideas from this Table.", instructions: "Suggest one stop around food, music, a hobby or a favourite kind of place. See which suggestions fit together." },
  },
  {
    title: "Share your personality",
    quick: { prompt: "What’s a tiny habit that says a lot about you?", instructions: "Share the habit and the reason it stuck. Reply with a genuine point of curiosity." },
    story: { prompt: "What would a friend notice first about your ideal Sunday?", instructions: "Paint a short picture and invite someone to add a very different detail." },
    playful: { prompt: "Tell us about a tiny detour that turned into a good story.", instructions: "Share as much as feels comfortable. Ask a gentle follow-up if a story makes you curious." },
  },
  {
    title: "Make a plan together",
    quick: { prompt: "What simple plan would feel easy for this group to try?", instructions: "Suggest one low-pressure activity. Use the poll if one is available." },
    story: { prompt: "Imagine this Table had an hour to spend together. How would we use it?", instructions: "Propose a plan that makes it easy for people to join or pass. Vote if a poll is available." },
    playful: { prompt: "What plan would get a ‘count me in’ from you?", instructions: "Vote if the poll is open. Otherwise, post an idea with a time and a public place or an online alternative." },
  },
  {
    title: "Reflect and connect",
    quick: { prompt: "What’s one moment from the Table you’ll remember?", instructions: "Thanks for spending five days together. You can send private connection requests to up to five Table members, or leave it here. Keep individual choices out of group chat." },
    story: { prompt: "What made a conversation here feel natural?", instructions: "Take a moment to reflect on the week. If you’d like to keep talking, privately request up to five Table members. There’s no obligation to send a request." },
    playful: { prompt: "Give these five days a three-word title.", instructions: "Say goodbye in the group if you’d like. You can send private connection requests to up to five Table members, or simply take the good moments with you." },
  },
] as const;

export function fallbackPlan(tableId: string): HostPlan {
  const hash = [...tableId].reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 0);
  const names = Object.keys(nameStyles) as HostPlan["name"][];
  return {
    name: names[hash % names.length], welcome: "warm", explanation: "starting_point", evidence: [1, 2, 3],
    starter: "give_a_tip", activities: dailyLibrary.map((_, index) => activityStyles[(hash + index) % activityStyles.length]),
    poll: "weekend",
  };
}

export function validateHostResponse(value: string, available: number) {
  const response: unknown = JSON.parse(value);
  const plan = hostPlanSchema.parse(response);
  if (plan.evidence.length !== available || new Set(plan.evidence).size !== available
    || plan.evidence.some((position) => position > available)) throw new Error("Host response contains invalid evidence references");
  return plan;
}

export async function planTableHost(tableId: string, input: HostOverlap[], generate?: (data: HostOverlap[]) => Promise<string>) {
  const evidence = approvedOverlaps(input);
  if (generate && evidence.length) {
    try {
      return { source: "gemini" as const, plan: validateHostResponse(await generate(evidence), evidence.length) };
    } catch {
      // Providers, quota failures and invalid output use the same deterministic path.
    }
  }
  return { source: "fallback" as const, plan: fallbackPlan(tableId) };
}

const welcomeCopy = {
  warm: "Welcome to the Table. Take a breath, take a seat, and get to know the people around you.",
  casual: "Pull up a chair. A small hello is enough to get this Table started.",
  curious: "Six seats and six different perspectives. See what you’re curious to ask about first.",
};
const introCopy = {
  starting_point: "You were grouped to give everyone a starting point for conversation.",
  shared_routine: "Your Table brings together people with some shared social context and room to discover more.",
  conversation: "Mutuals looks for common ground that makes a first conversation easier.",
};

export type HostCopy = {
  welcome: string; why: string; overlaps: HostOverlap[]; starter: string;
  activities: { title: string; prompt: string; instructions: string }[];
};

export function renderHost(plan: HostPlan, currentRows: HostOverlap[]): HostCopy {
  const current = approvedOverlaps(currentRows);
  const overlaps = [...new Set([...plan.evidence.map((slot) => current[slot - 1]), ...current].filter(Boolean))].slice(0, 3);
  const first = overlaps[0];
  const subject = first?.kind === "activity" ? first.label.toLowerCase() : first?.label;
  const starters = {
    first_memory: subject ? `What’s your first fond memory connected to ${subject}?` : "What’s a small memory that always brings you back to a good day?",
    give_a_tip: subject ? `What’s a recommendation you’d share about ${subject}?` : "What’s one overlooked recommendation you’d share with this group?",
    teach_a_friend: subject ? `What would you tell a curious friend about ${subject}?` : "What’s one thing you’d happily teach a curious friend?",
  };
  const welcomeContext = first?.kind === "activity" ? ` Some members share an interest in ${subject}.`
    : first ? ` Some members have ${subject} in common.` : "";
  return {
    welcome: `${welcomeCopy[plan.welcome]} Over the next five days, you can get to know each other at your own pace.${welcomeContext} Say hello when you’re ready. ${starters[plan.starter]}`,
    why: overlaps.length ? `${introCopy[plan.explanation]} Members who opted in shared ${new Intl.ListFormat("en", { type: "conjunction" }).format(overlaps.map(({ label }) => label))}.`
      : introCopy[plan.explanation],
    overlaps,
    starter: starters[plan.starter],
    activities: dailyLibrary.map((day, index) => {
      const variant = day[plan.activities[index]];
      return { title: day.title, ...variant, prompt: index === 1 && subject
        ? `Some members mentioned ${subject}. ${variant.prompt}` : variant.prompt };
    }),
  };
}
