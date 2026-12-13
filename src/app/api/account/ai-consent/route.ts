import { aiConsentInput, isSameOriginConsentRequest } from "@/lib/ai/consent";
import { getVerifiedUser } from "@/lib/auth/account";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const failure = (status: number) => Response.json({ error: "Could not save your AI consent." }, { status, headers });

export async function POST(request: Request) {
  if (!isSameOriginConsentRequest(request)) return failure(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return failure(415);
  const current = await getVerifiedUser();
  if (!current) return failure(401);
  const input = aiConsentInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure(400);
  const { data, error } = await current.supabase.rpc("my_ai_consent", input.data);
  if (error || data !== input.data.decision) return failure(503);
  return Response.json({ granted: data }, { headers });
}
