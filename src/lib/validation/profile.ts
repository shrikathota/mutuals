import { z } from "zod";

export const interests = ["Filter coffee", "Badminton", "Books", "Board games", "Music", "Trekking",
  "Coding", "Photography", "Cooking", "Cinema", "Fitness", "Art", "Gardening", "Volunteering", "Travel"] as const;
export const genders = ["Woman", "Man", "Non-binary", "Another identity", "Prefer not to say"] as const;
export const intentions = {
  serious: "Serious relationship",
  friends_first: "Friends-first",
  exploring: "Exploring",
  friendship_only: "Friendship only",
} as const;
export const steps = ["About you", "Your roots", "Your weekend", "Your intentions"] as const;
export const documentVersion = "2026-12-10";

const text = (maximum: number) => z.string().trim().min(1, "This field is required.").max(maximum);
export function ageAt(birthDate: string, today = new Date().toISOString().slice(0, 10)) {
  const [year, month, day] = birthDate.split("-").map(Number);
  const [currentYear, currentMonth, currentDay] = today.split("-").map(Number);
  const birthdayInFuture = currentMonth < month || (currentMonth === month && currentDay < day);
  return currentYear - year - Number(birthdayInFuture);
}

export function languageList(value: string) {
  const names = new Map<string, string>();
  for (const label of value.split(",")) {
    const name = label.trim();
    if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
  }
  return [...names.values()];
}

export const aboutSchema = z.object({
  name: text(80),
  birthDate: z.iso.date("Enter a valid date of birth.").refine((date) => {
    const age = ageAt(date);
    return age >= 18 && age <= 120;
  }, "Mutuals is for adults aged 18 and up. Check your date of birth."),
  gender: z.enum(genders, "Choose a gender option."),
  pronouns: z.string().trim().max(40),
  bio: text(500),
});
export const rootsSchema = z.object({
  city: text(100),
  hometown: text(100),
  college: text(160),
  graduationYear: z.string().regex(/^\d{4}$/, "Enter a four-digit year.")
    .refine((year) => Number(year) >= 1900 && Number(year) <= 2200, "Enter a year from 1900 to 2200."),
  domain: text(120),
  languages: z.string().max(480).refine((value) => {
    const values = languageList(value);
    return values.length >= 1 && values.length <= 8 && values.every((name) => name.length <= 60);
  }, "Enter one to eight languages, separated by commas."),
});
export const weekendSchema = z.object({
  interests: z.array(z.enum(interests)).min(3, "Choose at least three activities.").max(12)
    .refine((values) => new Set(values).size === values.length, "Choose distinct activities."),
});
const years = z.string().regex(/^\d{2,3}$/, "Enter an age from 18 to 120.")
  .refine((value) => Number(value) >= 18 && Number(value) <= 120, "Enter an age from 18 to 120.");
const intentionsShape = {
  intention: z.enum(["serious", "friends_first", "exploring", "friendship_only"], "Choose an intention."),
  connection: z.enum(["friends", "dating", "both"], "Choose a kind of connection."),
  minimumAge: years,
  maximumAge: years,
  preferredGenders: z.array(z.enum(genders)).max(genders.length),
};
function checkPreferences(input: z.infer<z.ZodObject<typeof intentionsShape>>, context: z.RefinementCtx) {
  if (Number(input.minimumAge) > Number(input.maximumAge)) {
    context.addIssue({ code: "custom", path: ["maximumAge"], message: "The maximum must be at least the minimum." });
  }
  if ((input.intention === "friendship_only" && input.connection !== "friends")
    || (input.intention === "serious" && input.connection === "friends")
    || (input.intention === "friends_first" && input.connection === "dating")) {
    context.addIssue({ code: "custom", path: ["connection"], message: "Choose a connection that fits your intention." });
  }
}
export const consentSchema = z.object({
  guidelines: z.literal(true, "Accept the community guidelines and terms to continue."),
  privacy: z.literal(true, "Accept the privacy policy to continue."),
});
export const preferencesSchema = z.object(intentionsShape).superRefine(checkPreferences);
export const completeProfileSchema = z.object({
  ...aboutSchema.shape, ...rootsSchema.shape, ...weekendSchema.shape, ...intentionsShape,
}).superRefine(checkPreferences);

// Drafts may be incomplete. Size and type limits apply before anything is stored.
export const draftSchema = z.object({
  name: z.string().max(80), birthDate: z.string().max(10), gender: z.enum(["", ...genders]),
  pronouns: z.string().max(40), bio: z.string().max(500), city: z.string().max(100),
  hometown: z.string().max(100), college: z.string().max(160), graduationYear: z.string().max(4),
  domain: z.string().max(120), languages: z.string().max(480), interests: z.array(z.enum(interests)).max(12),
  intention: z.enum(["", "serious", "friends_first", "exploring", "friendship_only"]),
  connection: z.enum(["", "friends", "dating", "both"]),
  minimumAge: z.string().max(3), maximumAge: z.string().max(3),
  preferredGenders: z.array(z.enum(genders)).max(genders.length),
  guidelines: z.boolean(), privacy: z.boolean(),
});
export type ProfileValues = z.infer<typeof draftSchema>;

export const emptyProfile: ProfileValues = {
  name: "", birthDate: "", gender: "", pronouns: "", bio: "", city: "", hometown: "", college: "",
  graduationYear: "", domain: "", languages: "", interests: [], intention: "", connection: "",
  minimumAge: "18", maximumAge: "120", preferredGenders: [], guidelines: false, privacy: false,
};

export const memberSettingsSchema = z.object({
  table_alerts: z.boolean(), experience_alerts: z.boolean(), share_pronouns: z.boolean(), share_hometown: z.boolean(),
  share_table_overlaps: z.boolean(),
  share_profile_summary: z.boolean(),
  share_host_context: z.boolean(),
});
export type MemberSettings = z.infer<typeof memberSettingsSchema>;
export const defaultSettings: MemberSettings = {
  table_alerts: true, experience_alerts: true, share_pronouns: true, share_hometown: false,
  share_table_overlaps: false,
  share_profile_summary: false,
  share_host_context: false,
};
