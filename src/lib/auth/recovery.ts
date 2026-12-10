import "server-only";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

const recoveryCookie = "mutuals-recovery";
type ServerClient = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

async function verifiedSessionId(supabase: ServerClient) {
  const { data } = await supabase.auth.getClaims();
  return data?.claims.session_id;
}

export async function beginRecovery(supabase: ServerClient) {
  const sessionId = await verifiedSessionId(supabase);
  if (!sessionId) return false;
  const appUrl = getSupabaseConfig()?.appUrl;
  (await cookies()).set(recoveryCookie, sessionId, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 600,
    secure: Boolean(appUrl && new URL(appUrl).protocol === "https:"),
  });
  return true;
}

export async function hasRecoverySession(supabase: ServerClient | null) {
  const marker = (await cookies()).get(recoveryCookie)?.value;
  return Boolean(marker && supabase && marker === await verifiedSessionId(supabase));
}

export async function clearRecovery() {
  (await cookies()).delete(recoveryCookie);
}
