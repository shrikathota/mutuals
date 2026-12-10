"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { ErrorMessage } from "@/components/ui/states";
import { forgotPassword, login, register as registerAccount, resetPassword } from "@/lib/auth/actions";
import { forgotSchema, loginSchema, registerSchema, resetSchema } from "@/lib/validation/auth";

const forms = {
  login: { action: login, schema: loginSchema, label: "Sign in" },
  register: { action: registerAccount, schema: registerSchema, label: "Create account" },
  forgot: { action: forgotPassword, schema: forgotSchema, label: "Send reset link" },
  reset: { action: resetPassword, schema: resetSchema, label: "Update password" },
};

type Fields = { email: string; password: string; confirmPassword: string };

export function AuthForm({ mode, configured }: { mode: keyof typeof forms; configured: boolean }) {
  const [alert, setAlert] = useState<{ error?: string; notice?: string }>({});
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm<Fields>();
  const form = forms[mode];
  const onSubmit = handleSubmit(async (values) => {
    setAlert({});
    const parsed = form.schema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "email" || field === "password" || field === "confirmPassword") {
          setError(field, { message: issue.message }, { shouldFocus: true });
        }
      }
      return;
    }

    const result = await form.action(parsed.data);
    setAlert(result);
    if (result.notice) {
      reset();
      toast.success(result.notice);
    }
  });

  if (!configured) return <ErrorMessage>Authentication is temporarily unavailable.</ErrorMessage>;

  return <form className="space-y-5" method="post" onSubmit={onSubmit} noValidate>
    {mode !== "reset" && <FormField id="email" label="Email address" type="email" autoComplete="email" required error={errors.email?.message} {...register("email")} />}
    {mode !== "forgot" && <FormField id="password" label={mode === "reset" ? "New password" : "Password"} type="password"
      autoComplete={mode === "login" ? "current-password" : "new-password"} error={errors.password?.message}
      hint={mode === "login" ? undefined : "Use at least 12 characters."} required {...register("password")} />}
    {mode === "reset" && <FormField id="confirmPassword" label="Confirm new password" type="password"
      autoComplete="new-password" error={errors.confirmPassword?.message} required {...register("confirmPassword")} />}
    {alert.error && <ErrorMessage>{alert.error}</ErrorMessage>}
    {alert.notice && <p role="status" className="rounded-xl bg-secondary p-3 text-sm text-primary">{alert.notice}</p>}
    <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? "Working…" : form.label}</Button>
  </form>;
}
