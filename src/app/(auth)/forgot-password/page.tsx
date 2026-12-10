import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { checkAccess } from "@/lib/auth/account";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const metadata = { title: "Forgot password" };

export default async function ForgotPassword() {
  await checkAccess("guest");
  return <>
    <h1 className="text-4xl">Forgot your password?</h1>
    <p className="my-4 text-muted">Enter your email to request a reset link.</p>
    <AuthForm mode="forgot" configured={Boolean(getSupabaseConfig())} />
    <Link className="mt-5 inline-block text-sm font-semibold text-primary underline underline-offset-4" href="/login">Back to sign in</Link>
  </>;
}
