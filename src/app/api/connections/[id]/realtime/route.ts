import { liveSession } from "@/lib/supabase/live-session";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return liveSession((await params).id, "connection");
}
