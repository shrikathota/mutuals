"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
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

type Fields = { email: string; password: string; confirmPassword: string; accountType: "individual" | "organisation" };

export function AuthForm({ mode, configured }: { mode: keyof typeof forms; configured: boolean }) {
  const [alert, setAlert] = useState<{ error?: string; notice?: string }>({});
  const { register, handleSubmit, setError, reset, control, formState: { errors, isSubmitting } } = useForm<Fields>({
    defaultValues: { accountType: "individual" },
  });
  const accountType = useWatch({ control, name: "accountType" });
  const organisation = mode === "register" && accountType === "organisation";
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
      reset({ accountType: "individual" });
      toast.success(result.notice);
    }
  });

  if (!configured) return <ErrorMessage>Authentication is temporarily unavailable.</ErrorMessage>;

  return <form className="space-y-5" method="post" onSubmit={onSubmit} noValidate>
    {mode === "register" && <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">I’m joining as</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {([["individual", "An individual", "Join weekly Tables and events. You can apply to host later."],
          ["organisation", "An organisation", "A club or brand that hosts events. Organisation accounts can’t join Tables."]] as const)
          .map(([value, label, hint]) => <label key={value} className="flex cursor-pointer gap-2 rounded-xl border border-border bg-card p-3 text-sm has-checked:border-primary has-checked:bg-secondary">
            <input type="radio" value={value} className="mt-1 size-4 accent-primary" {...register("accountType")} />
            <span><span className="block font-semibold text-primary">{label}</span><span className="text-muted">{hint}</span></span>
          </label>)}
      </div>
    </fieldset>}
    {mode !== "reset" && <FormField id="email" label={organisation ? "Official work email" : "Email address"} type="email" autoComplete="email" required
      hint={organisation ? "Use your club or company domain. Free providers such as Gmail, Yahoo and Outlook are not accepted." : undefined}
      error={errors.email?.message} {...register("email")} />}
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
