import { timingSafeEqual } from "node:crypto";
import { runTableAllocation } from "@/lib/matching/allocate";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "Table job unavailable" }, { status: 503 });
  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const supabase = createSupabaseServiceClient();
  if (!supabase) return Response.json({ error: "Table job unavailable" }, { status: 503 });
  try {
    const result = await runTableAllocation(supabase);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Weekly Table job failed");
    return Response.json({ error: "Table job failed" }, { status: 500 });
  }
}
