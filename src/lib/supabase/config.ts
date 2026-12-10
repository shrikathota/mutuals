import { z } from "zod";

const appOrigin = z.url({ protocol: /^https?$/ }).transform((value) => new URL(value)).refine(
  (url) => url.pathname === "/" && !url.search && !url.hash && !url.username && !url.password
    && (url.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)),
).transform((url) => url.origin);

const publicConfig = z.object({
  url: z.url({ protocol: /^https?$/ }),
  key: z.string().trim().min(1),
  appUrl: appOrigin,
});

export function authCookieOptions(appUrl: string) {
  return { httpOnly: true, secure: appUrl.startsWith("https:"), sameSite: "lax" as const };
}

export function getSupabaseConfig() {
  const result = publicConfig.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    appUrl: process.env.NEXT_PUBLIC_APP_URL,
  });
  return result.success ? result.data : null;
}
