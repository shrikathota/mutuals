import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { checkAccess } from "@/lib/auth/account";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const metadata = { title: "Create an account" };

export default async function Register() {
  await checkAccess("guest");
  return <>
    <h1 className="text-4xl">Join Mutuals</h1>
    <p className="my-4 text-muted">Create your account to get started. Mutuals is for people aged 18 and up.</p>
    <AuthForm mode="register" configured={Boolean(getSupabaseConfig())} />
    <Link className="mt-5 inline-block text-sm font-semibold text-primary underline underline-offset-4" href="/login">Already have an account? Sign in</Link>
  </>;
}
