import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { SignedInNotice } from "@/components/auth/signed-in-notice";
import { readSignedInAccount } from "@/lib/auth/account";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const metadata = { title: "Create an account" };

export default async function Register() {
  const account = await readSignedInAccount();
  if (account) return <SignedInNotice account={account} />;
  if (process.env.MUTUALS_DEMO_MODE === "true") return <>
    <h1 className="text-4xl">Join the evaluator demo</h1>
    <p className="my-4 text-muted">This workspace uses pre-seeded fictional accounts. Open the walkthrough and sign in with the evaluator credentials shared privately.</p>
    <Link className="font-semibold text-primary underline underline-offset-4" href="/demo">Open evaluator walkthrough</Link>
  </>;
  return <>
    <h1 className="text-4xl">Join Mutuals</h1>
    <p className="my-4 text-muted">Create your account to get started. Mutuals is for people aged 18 and up.</p>
    <AuthForm mode="register" configured={Boolean(getSupabaseConfig())} />
    <Link className="mt-5 inline-block text-sm font-semibold text-primary underline underline-offset-4" href="/login">Already have an account? Sign in</Link>
  </>;
}
