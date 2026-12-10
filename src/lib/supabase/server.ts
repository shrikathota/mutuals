import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { authCookieOptions, getSupabaseConfig } from "./config";
import type { AccountDatabase } from "@/types/database";

export async function createSupabaseServerClient(writable = false) {
  const store = await cookies();
  const config = getSupabaseConfig();
  if (!config) return null;

  return createServerClient<AccountDatabase>(config.url, config.key, {
    cookieOptions: authCookieOptions(config.appUrl),
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        if (!writable) return; // Proxy persists refreshes for server-rendered pages.
        for (const { name, value, options } of values) store.set(name, value, options);
      },
    },
  });
}
