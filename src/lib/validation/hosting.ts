import { z } from "zod";
import { categories, ticketRange } from "@/lib/commerce/offers";

// Keep in sync with mutuals_private.is_free_email_domain in the host_events migration.
export const freeEmailDomains = [
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.in", "yahoo.in", "ymail.com", "rocketmail.com",
  "outlook.com", "outlook.in", "hotmail.com", "hotmail.co.in", "live.com", "live.in", "msn.com",
  "icloud.com", "me.com", "mac.com", "proton.me", "protonmail.com", "pm.me", "aol.com", "gmx.com", "gmx.net",
  "mail.com", "zoho.com", "zohomail.in", "yandex.com", "rediffmail.com", "tutanota.com", "tuta.io", "fastmail.com",
];
const freeProviderPrefix = /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|icloud|proton|protonmail|aol|gmx|yandex|rediffmail)\./;

export function isWorkEmail(email: string) {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  return Boolean(domain) && !freeEmailDomains.includes(domain) && !freeProviderPrefix.test(domain);
}

export const accountTypes = { individual: "Individual", organisation: "Organisation" } as const;
export type AccountType = keyof typeof accountTypes;

const httpsUrl = z.string().trim().max(300, "Use a shorter link.")
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname.includes(".") && !/\s/.test(value);
    } catch { return false; }
  }, "Enter a full https:// link.");

/** Accepts an Instagram handle (@club or club) or any https link, such as a Strava club URL. */
export const socialLink = z.string().trim().min(1, "Add an official social link.").max(300)
  .transform((value) => /^@?[A-Za-z0-9._]{1,30}$/.test(value) ? `https://www.instagram.com/${value.replace(/^@/, "")}` : value)
  .pipe(httpsUrl);

const optionalText = (max: number) => z.string().trim().max(max).optional().transform((value) => value || undefined);
const proofLinks = z.array(z.string().trim()).max(3).transform((links) => links.filter(Boolean)).pipe(z.array(httpsUrl).max(3));
const base = {
  name: z.string().trim().min(2, "Enter a name of at least 2 characters.").max(120),
  city: z.string().trim().min(1, "Enter a city.").max(100),
  about: optionalText(1000),
  proofLinks,
  keepPaths: z.array(z.string()).max(3).default([]),
};

export const organisationApplication = z.strictObject({
  ...base, socialLink,
});
export const individualApplication = z.strictObject({
  ...base,
  socialLink: z.string().trim().max(300).optional().transform((value) => value || undefined).pipe(socialLink.optional()),
  addressLine: z.string().trim().min(5, "Enter the street address.").max(300),
  locality: z.string().trim().min(2, "Enter the locality or area.").max(120),
  postalCode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a 6-digit PIN code."),
});

export const proofBucket = "host-proofs";
export const proofLimit = 2 * 1024 * 1024;
export const proofExtensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export function proofPath(userId: string, id: string, mime: keyof typeof proofExtensions) {
  return `${userId}/${id}.${proofExtensions[mime]}`;
}
export function isOwnProofPath(userId: string, path: string) {
  return new RegExp(`^${userId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(path);
}

export const hostedTicketRange = ticketRange;
const categoryKeys = Object.keys(categories) as [keyof typeof categories, ...(keyof typeof categories)[]];

/** Interpret a datetime-local value as India Standard Time. */
export function istDate(value: string) {
  return new Date(`${value}:00+05:30`);
}

export const hostEventSchema = z.strictObject({
  requestId: z.uuid(),
  title: z.string().trim().min(3, "Use at least 3 characters.").max(150),
  description: z.string().trim().min(20, "Describe the event in at least 20 characters.").max(2400),
  category: z.enum(categoryKeys, "Choose a category."),
  startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a date and time.")
    .refine((value) => {
      const time = istDate(value).getTime();
      return time > Date.now() + 60 * 60 * 1000 && time < Date.now() + 364 * 24 * 60 * 60 * 1000;
    }, "Choose a time at least an hour from now and within a year."),
  city: z.string().trim().min(1, "Enter a city.").max(100),
  venue: z.string().trim().min(1, "Enter the venue name.").max(160),
  address: z.string().trim().min(5, "Enter the full venue address.").max(300),
  capacity: z.number("Enter a capacity.").int("Use a whole number.").min(1, "Allow at least one ticket.").max(1000, "Up to 1,000 tickets."),
  priceRupees: z.number("Enter a ticket price.").int("Use whole rupees.")
    .min(hostedTicketRange.minimum / 100, `Minimum ₹${hostedTicketRange.minimum / 100}.`)
    .max(hostedTicketRange.maximum / 100, `Maximum ₹${(hostedTicketRange.maximum / 100).toLocaleString("en-IN")}.`),
});
export type HostEventInput = z.input<typeof hostEventSchema>;

export const hostReviewSchema = z.strictObject({
  id: z.uuid(), version: z.string().min(1).max(64), approve: z.boolean(),
  note: z.string().trim().max(1000),
}).refine(({ approve, note }) => approve || note.length > 0, { path: ["note"], message: "Give a reason for rejecting." });
