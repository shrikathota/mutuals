"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { ErrorMessage } from "@/components/ui/states";
import { deleteAccount, saveSettings } from "@/lib/profile/actions";
import type { MemberSettings } from "@/lib/validation/profile";

const options = [
  { heading: "Notifications", items: [
    ["table_alerts", "Table updates", "In-app alerts for Table assignments, prompts and Day 5 connection requests opening."],
    ["experience_alerts", "Experience updates", "In-app alerts about your mixer bookings."],
  ] },
  { heading: "Profile privacy", items: [
    ["share_pronouns", "Share pronouns", "Show your pronouns to people seated at your Table."],
    ["share_hometown", "Share hometown", "Show your hometown to people seated at your Table."],
    ["share_table_overlaps", "Share activities and languages", "Include an activity or language in your Table’s overlap summary when another member opts in and shares it too."],
    ["share_profile_summary", "Share your short bio", "Show your short bio to Table members on Day 5, to people you send connection requests to, and to your connections."],
    ["share_host_context", "Use shared overlaps with Gemini", "Allow Google’s Gemini service to use approved overlap labels and group counts when at least two members opt in to both sharing settings."],
  ] },
] satisfies { heading: string; items: [keyof MemberSettings, string, string][] }[];

export function SettingsPanel({ initial }: { initial: MemberSettings }) {
  const [values, setValues] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  return <form method="post" className="space-y-6 rounded-3xl border border-border bg-card p-6" onSubmit={(event) => {
    event.preventDefault();
    setMessage("");
    start(async () => {
      try {
        const result = await saveSettings(values);
        if (result.error) setMessage(result.error);
        else toast.success("Preferences saved");
      } catch { setMessage("Could not save your preferences. Try again."); }
    });
  }}>
    {options.map(({ heading, items }) => <fieldset key={heading} className="space-y-4" disabled={pending}>
      <legend className="mb-3 font-serif text-2xl text-primary">{heading}</legend>
      {items.map(([field, label, description]) => <div className="flex gap-3" key={field}>
        <input type="checkbox" id={field} checked={values[field]} aria-describedby={`${field}-hint`} className="mt-1 size-4 accent-primary"
          onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.checked }))} />
        <div><label htmlFor={field} className="font-semibold">{label}</label><p id={`${field}-hint`} className="text-sm text-muted">{description}</p></div>
      </div>)}
    </fieldset>)}
    {message && <ErrorMessage>{message}</ErrorMessage>}
    <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save preferences"}</Button>
  </form>;
}

export function DeleteAccountPanel({ available, synthetic }: { available: boolean; synthetic: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  return <section className="rounded-3xl border border-destructive/25 bg-card p-6">
    <h2 className="text-2xl">Delete account</h2>
    <p className="mt-2 max-w-xl text-muted">Permanently remove your account, profile, photo and associated participation. This cannot be undone.</p>
    {synthetic ? <p className="mt-3 text-sm text-muted">This shared synthetic account is reserved for evaluators. The demo administrator can reset its Table.</p> :
    available ? <details className="mt-4">
      <summary className="w-fit cursor-pointer rounded font-semibold text-destructive underline underline-offset-4">Start account deletion</summary>
      <form method="post" className="mt-5 max-w-sm space-y-4" onSubmit={(event) => {
        event.preventDefault();
        setError("");
        start(async () => {
          const result = await deleteAccount({ confirmation, password });
          if (result?.error) setError(result.error);
        });
      }}>
        <FormField id="delete-password" type="password" autoComplete="current-password" label="Current password" required
          value={password} onChange={(event) => setPassword(event.target.value)} />
        <FormField id="delete-confirmation" label="Type DELETE to confirm" autoComplete="off" required
          value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <Button className="bg-destructive hover:bg-destructive/90" type="submit" disabled={pending || confirmation !== "DELETE" || !password}>
          {pending ? "Deleting…" : "Permanently delete my account"}
        </Button>
      </form>
    </details> : <p className="mt-3 text-sm">To request account deletion on this deployment, <Link href="/contact" className="font-semibold underline">contact Mutuals</Link>.</p>}
  </section>;
}
