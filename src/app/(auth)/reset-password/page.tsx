import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { hasRecoverySession } from "@/lib/auth/recovery";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Reset password" };

export default async function ResetPassword() {
  if (!await hasRecoverySession(await createSupabaseServerClient())) redirect("/forgot-password");
  return <>
    <h1 className="text-4xl">Choose a new password</h1>
    <p className="my-4 text-muted">Your new password will replace the one you used before.</p>
    <AuthForm mode="reset" configured />
  </>;
}
