import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { SignedInNotice } from "@/components/auth/signed-in-notice";
import { readSignedInAccount } from "@/lib/auth/account";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const account = await readSignedInAccount();
  if (account) return <SignedInNotice account={account} />;
  const { reset } = await searchParams;
  return <>
    <h1 className="text-4xl">Welcome back</h1>
    <p className="my-4 text-muted">Sign in to Mutuals.</p>
    {reset === "success" && <p role="status" className="mb-4 rounded-xl bg-secondary p-3 text-sm text-primary">Password updated. Sign in with your new password.</p>}
    <AuthForm mode="login" configured={Boolean(getSupabaseConfig())} />
    <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm font-semibold text-primary">
      <Link className="underline underline-offset-4" href="/forgot-password">Forgot password?</Link>
      <Link className="underline underline-offset-4" href="/register">Create an account</Link>
    </div>
  </>;
}
