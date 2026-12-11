import { getVerifiedUser } from "@/lib/auth/account";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET() {
  const current = await getVerifiedUser();
  if (!current) return Response.json({ error: "Sign in to export your account data." }, { status: 401, headers });
  const { data, error } = await current.supabase.rpc("my_account_export");
  if (error || !data) return Response.json({ error: "Could not export your account data. Try again later." }, { status: 503, headers });
  return Response.json(data, { headers: { ...headers, "Content-Disposition": 'attachment; filename="mutuals-account.json"' } });
}
