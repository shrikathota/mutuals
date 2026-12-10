import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { AccountDatabase } from "@/types/database";
import { getSupabaseConfig } from "./config";

export function createSupabaseServiceClient() {
  const config = getSupabaseConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!config || !key) return null;
  return createClient<AccountDatabase>(config.url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
