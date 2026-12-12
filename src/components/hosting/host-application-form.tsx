"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { ErrorMessage } from "@/components/ui/states";
import { submitHostApplication } from "@/lib/hosting/actions";

type Initial = {
  name: string; city: string; about: string; socialLink: string; proofLinks: string[];
  addressLine: string; locality: string; postalCode: string;
  proofs: { path: string; url: string | null }[];
};
const field = "mt-2 block w-full rounded-xl border border-border bg-card px-3.5 py-3 text-base";

export function HostApplicationForm({ organisation, initial }: { organisation: boolean; initial: Initial }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const links = [0, 1, 2].map((index) => initial.proofLinks[index] ?? "");
  return <form className="space-y-6" method="post" encType="multipart/form-data" onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setErrors({});
    start(async () => {
      try {
        const result = await submitHostApplication(form);
        if (result.saved) return router.replace("/host?submitted=1");
        setError(result.error ?? "Could not submit your application.");
        setErrors(result.fieldErrors ?? {});
      } catch {
        setError("Could not submit your application. Screenshots must be under 2 MB each. Try again.");
      }
    });
  }}>
    <fieldset className="space-y-5" disabled={pending}>
      <legend className="mb-2 text-2xl font-serif">{organisation ? "About your organisation" : "About you as a host"}</legend>
      <FormField id="name" name="name" label={organisation ? "Organisation name" : "Host name shown on your events"} required
        defaultValue={initial.name} maxLength={120} error={errors.name} />
      <FormField id="city" name="city" label="City" required defaultValue={initial.city} maxLength={100} error={errors.city} />
      <div>
        <label htmlFor="about" className="block text-sm font-semibold">What kind of events do you run? <span className="font-normal text-muted">(optional)</span></label>
        <textarea id="about" name="about" rows={3} maxLength={1000} defaultValue={initial.about} className={field} />
      </div>
      <FormField id="socialLink" name="socialLink" label={organisation ? "Official social link" : "Social link (optional)"}
        required={organisation} defaultValue={initial.socialLink} maxLength={300} error={errors.socialLink}
        hint="An Instagram handle such as @yourclub, a Strava club URL, or another https:// link." />
    </fieldset>

    {!organisation && <fieldset className="space-y-5" disabled={pending}>
      <legend className="mb-2 text-2xl font-serif">Event address</legend>
      <p className="text-sm text-muted">The address where you’ll host. Our team verifies it before you can publish. It stays private until you list it on an event.</p>
      <FormField id="addressLine" name="addressLine" label="Street address" required defaultValue={initial.addressLine} maxLength={300} error={errors.addressLine} />
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="locality" name="locality" label="Locality or area" required defaultValue={initial.locality} maxLength={120} error={errors.locality} />
        <FormField id="postalCode" name="postalCode" label="PIN code" required inputMode="numeric" pattern="[1-9][0-9]{5}"
          defaultValue={initial.postalCode} maxLength={6} error={errors.postalCode} />
      </div>
    </fieldset>}

    <fieldset className="space-y-4" disabled={pending}>
      <legend className="mb-2 text-2xl font-serif">Past event proof {organisation ? "" : <span className="text-base font-sans font-normal text-muted">(optional)</span>}</legend>
      <p className="text-sm text-muted">Add 1 to 3 proofs in total: links to an Instagram recap post, a Luma or Meetup page, or a Google Maps venue listing, and or screenshots (JPEG, PNG or WebP, up to 2 MB each).</p>
      {links.map((value, index) => <FormField key={index} id={`proofLink-${index}`} name="proofLink" type="url" label={`Proof link ${index + 1}`}
        placeholder="https://" defaultValue={value} maxLength={300} error={index === 0 ? errors.proofLinks : undefined} />)}
      {initial.proofs.length > 0 && <div className="space-y-2">
        <p className="text-sm font-semibold">Screenshots already submitted</p>
        <ul className="flex flex-wrap gap-3">
          {initial.proofs.map((proof, index) => <li key={proof.path}>
            <label className="flex items-center gap-2 rounded-xl border border-border bg-card p-2 text-sm">
              <input type="checkbox" name="keepPath" value={proof.path} defaultChecked className="size-4 accent-primary" />
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
              {proof.url ? <img src={proof.url} alt={`Submitted screenshot ${index + 1}`} className="h-14 w-20 rounded object-cover" /> : `Screenshot ${index + 1}`}
              Keep
            </label>
          </li>)}
        </ul>
      </div>}
      <div className="space-y-2">
        <label htmlFor="screenshot" className="block text-sm font-semibold">Upload screenshots</label>
        <input id="screenshot" name="screenshot" type="file" multiple accept="image/jpeg,image/png,image/webp"
          aria-describedby={errors.screenshot ? "screenshot-error" : undefined}
          className="block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-secondary file:px-4 file:py-2 file:font-semibold file:text-primary" />
        {errors.screenshot && <p id="screenshot-error" className="text-sm text-destructive">{errors.screenshot}</p>}
      </div>
    </fieldset>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <Button type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit for verification"}</Button>
  </form>;
}
