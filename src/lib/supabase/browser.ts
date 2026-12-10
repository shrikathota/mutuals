"use client";

import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";

// Browser sessions are intentionally independent of the server's HttpOnly Auth
// cookies. Member data currently flows through the authenticated server client.
export function createSupabaseBrowserClient() {
  const config = getSupabaseConfig();
  if (!config) return null;
  return createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
