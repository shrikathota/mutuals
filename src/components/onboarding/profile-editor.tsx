"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Camera, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { ErrorMessage } from "@/components/ui/states";
import { saveDraft, saveProfile, uploadProfilePhoto } from "@/lib/profile/actions";
import { photoLimit, photoTypes } from "@/lib/validation/photo";
import { aboutSchema, consentSchema, genders, interests, intentions, preferencesSchema, rootsSchema,
  steps, weekendSchema, type ProfileValues } from "@/lib/validation/profile";
import { cn } from "@/lib/utils/cn";

const schemas = [aboutSchema, rootsSchema, weekendSchema, preferencesSchema];
const selectStyle = "min-h-12 w-full rounded-xl border border-border bg-card px-3.5 aria-invalid:border-destructive";
type FieldErrors = Partial<Record<keyof ProfileValues | "photo", string>>;
type Field = keyof ProfileValues;
type Mode = { type: "onboarding"; step: number; revision: number } | { type: "edit"; version: string };

export function ProfilePhoto({ url, size = "size-20", name }: { url: string | null; size?: string; name: string }) {
  return <div className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-secondary text-primary", size)}>
    {url
      // Private signed URLs go directly to Storage to avoid caching them in an image optimizer.
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={url} alt={name ? `${name}'s profile photo` : "Your profile photo"} className="size-full object-cover" />
      : <Camera className="size-6" aria-hidden="true" />}
  </div>;
}

export function ProfileEditor({ initial, initialPhoto, mode }: { initial: ProfileValues; initialPhoto: string | null; mode: Mode }) {
  const [values, setValues] = useState(initial);
  const [step, setStep] = useState(mode.type === "onboarding" ? mode.step : 1);
  const [revision, setRevision] = useState(mode.type === "onboarding" ? mode.revision : 0);
  const [photo, setPhoto] = useState(initialPhoto);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const [saving, transition] = useTransition();
  const [uploading, upload] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const onboarding = mode.type === "onboarding";
  const busy = saving || uploading;

  function change<Key extends Field>(field: Key, value: ProfileValues[Key]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setNotice("");
  }

  function goTo(next: number) {
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function validateStep(index: number) {
    const found: FieldErrors = {};
    const schemasToCheck = index === 4 && onboarding ? [schemas[index - 1], consentSchema] : [schemas[index - 1]];
    for (const schema of schemasToCheck) {
      const result = schema.safeParse(values);
      if (!result.success) {
        for (const issue of result.error.issues) found[issue.path[0] as Field] ??= issue.message;
      }
    }
    if (index === 1 && !photo) found.photo = "Upload a profile photo to continue.";
    return found;
  }

  function showErrors(found: FieldErrors, invalidStep: number) {
    setErrors(found);
    goTo(invalidStep);
    requestAnimationFrame(() => document.getElementById(Object.keys(found)[0])?.focus());
  }

  function persist(next: number, confirmSave = false) {
    setFailure("");
    setNotice("");
    transition(async () => {
      const result = await saveDraft(values, next, revision);
      if (result.error) return setFailure(result.error);
      if (result.revision !== undefined) setRevision(result.revision);
      if (confirmSave) {
        setNotice("Progress saved. You can finish later.");
      } else {
        setErrors({});
        goTo(next);
      }
    });
  }

  function submit() {
    setFailure("");
    setNotice("");
    if (onboarding && step < 4) {
      const found = validateStep(step);
      if (Object.keys(found).length) return showErrors(found, step);
      persist(step + 1);
      return;
    }
    for (let index = 1; index <= steps.length; index++) {
      const found = validateStep(index);
      if (Object.keys(found).length) return showErrors(found, index);
    }
    transition(async () => {
      const result = await saveProfile(values, mode.type === "onboarding"
        ? { mode: "onboarding", revision }
        : { mode: "edit", version: mode.version });
      if (result?.error) setFailure(result.error);
    });
  }

  function selectPhoto(file: File | undefined) {
    if (!file) return;
    setErrors((previous) => ({ ...previous, photo: undefined }));
    if (file.size > photoLimit || !photoTypes.some((allowed) => file.type === allowed)) {
      setErrors((previous) => ({ ...previous, photo: "Choose a JPEG, PNG or WebP image up to 2 MB." }));
      return;
    }
    const payload = new FormData();
    payload.set("photo", file);
    upload(async () => {
      const result = await uploadProfilePhoto(payload);
      if (result.error || !result.photoUrl) {
        setErrors((previous) => ({ ...previous, photo: result.error ?? "Photo uploaded. Reload to see it." }));
      } else {
        setPhoto(result.photoUrl);
        toast.success("Profile photo saved");
      }
    });
  }

  function textField(field: keyof ProfileValues & ("name" | "birthDate" | "pronouns" | "city" | "hometown" | "college" | "graduationYear" | "domain" | "languages" | "minimumAge" | "maximumAge"),
    label: string, options: { type?: string; hint?: string; maxLength?: number; autoComplete?: string; inputMode?: "numeric" } = {}) {
    return <FormField id={field} label={label} value={values[field]} error={errors[field]}
      onChange={(event) => change(field, event.target.value)} {...options} required={field !== "pronouns"} />;
  }

  function dropdown<Key extends "gender" | "intention" | "connection">(field: Key, label: string, choices: [ProfileValues[Key], string][]) {
    return <div className="space-y-2">
      <label htmlFor={field} className="block text-sm font-semibold">{label}</label>
      <select id={field} value={values[field]} className={selectStyle} required aria-invalid={Boolean(errors[field])}
        aria-describedby={errors[field] ? `${field}-error` : undefined}
        onChange={(event) => {
          change(field, event.target.value as ProfileValues[Key]);
          if (field === "intention" && event.target.value === "friendship_only") change("connection", "friends");
        }}>
        <option value="">Select an option</option>
        {choices.map(([value, title]) => <option value={value} key={value}>{title}</option>)}
      </select>
      {errors[field] && <p className="text-sm text-destructive" id={`${field}-error`}>{errors[field]}</p>}
    </div>;
  }

  function toggleChoice<Key extends "interests" | "preferredGenders">(field: Key, item: ProfileValues[Key][number]) {
    const selected = values[field] as string[];
    const next = selected.includes(item) ? selected.filter((value) => value !== item) : [...selected, item];
    if (field !== "interests" || next.length <= 12) change(field, next as ProfileValues[Key]);
  }

  function choices<Key extends "interests" | "preferredGenders">(field: Key, options: readonly ProfileValues[Key][number][]) {
    return <div className="flex flex-wrap gap-2" aria-describedby={errors[field] ? `${field}-error` : undefined}>
      {options.map((item, index) => <label key={item} className="relative inline-flex cursor-pointer">
        <input type="checkbox" id={index === 0 ? field : undefined} className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0" checked={(values[field] as string[]).includes(item)}
          onChange={() => toggleChoice(field, item)} />
        <span className="flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
          {(values[field] as string[]).includes(item) && <Check className="size-3.5" aria-hidden="true" />}{item}
        </span>
      </label>)}
      {errors[field] && <p className="w-full text-sm text-destructive" id={`${field}-error`}>{errors[field]}</p>}
    </div>;
  }

  return <div className="max-w-3xl">
    <ol aria-label={onboarding ? "Onboarding progress" : "Profile sections"} className="mb-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {steps.map((title, index) => <li key={title}>
        {onboarding ? <span aria-current={step === index + 1 ? "step" : undefined}
          className={cn("block h-full border-t-2 px-1 py-2 text-sm", step >= index + 1 ? "border-primary font-semibold text-primary" : "border-border text-muted")}>
          {index + 1}. {title}
        </span> : <button type="button" aria-current={step === index + 1 ? "step" : undefined} disabled={busy} onClick={() => goTo(index + 1)}
          className={cn("w-full rounded-xl px-3 py-2 text-left text-sm", step === index + 1 ? "bg-primary text-primary-foreground" : "bg-card text-primary")}>
          {title}
        </button>}
      </li>)}
    </ol>
    <form className="rounded-3xl border border-border bg-card p-5 sm:p-8" onSubmit={(event) => { event.preventDefault(); submit(); }} method="post" noValidate>
      <div className="mb-6">
        {onboarding && <p className="mb-1 text-sm font-semibold text-muted">Step {step} of {steps.length}</p>}
        <h2 ref={heading} tabIndex={-1} className="text-3xl">{steps[step - 1]}</h2>
      </div>
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        {step === 1 && <>
          <div className="flex flex-wrap items-center gap-4">
            <ProfilePhoto url={photo} name={values.name} />
            <div className="min-w-0 flex-1 basis-52 space-y-1.5">
              <label htmlFor="photo" className="block text-sm font-semibold">Profile photo</label>
              <input id="photo" type="file" accept={photoTypes.join(",")} aria-describedby="photo-hint" aria-invalid={Boolean(errors.photo)}
                onChange={(event) => { selectPhoto(event.target.files?.[0]); event.target.value = ""; }}
                className="block max-w-full rounded text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-secondary file:px-4 file:py-2 file:font-semibold file:text-primary" />
              <p id="photo-hint" className={cn("text-sm", errors.photo ? "text-destructive" : "text-muted")}>
                {uploading ? "Uploading photo…" : errors.photo ?? "JPEG, PNG or WebP, up to 2 MB. Photo changes save immediately."}
              </p>
            </div>
          </div>
          {textField("name", "Name", { maxLength: 80, autoComplete: "name" })}
          {textField("birthDate", "Date of birth", { type: "date", autoComplete: "bday", hint: "Your date of birth stays private. Mutuals is for adults 18 and up." })}
          <div className="grid gap-5 sm:grid-cols-2">
            {dropdown("gender", "Gender", genders.map((value) => [value, value]))}
            {textField("pronouns", "Pronouns (optional)", { maxLength: 40 })}
          </div>
          <div className="space-y-2">
            <label htmlFor="bio" className="block text-sm font-semibold">Short bio</label>
            <textarea id="bio" className="min-h-25 w-full rounded-xl border border-border bg-card p-3 aria-invalid:border-destructive"
              placeholder="What would you tell someone over coffee?" required maxLength={500} rows={3}
              value={values.bio} onChange={(event) => change("bio", event.target.value)}
              aria-invalid={Boolean(errors.bio)} aria-describedby={errors.bio ? "bio-error" : undefined} />
            {errors.bio && <p className="text-sm text-destructive" id="bio-error">{errors.bio}</p>}
          </div>
        </>}
        {step === 2 && <>
          <div className="grid gap-5 sm:grid-cols-2">
            {textField("city", "Current city", { maxLength: 100 })}
            {textField("hometown", "Hometown", { maxLength: 100 })}
            {textField("college", "College", { maxLength: 160 })}
            {textField("graduationYear", "Graduation year", { maxLength: 4, inputMode: "numeric" })}
          </div>
          {textField("domain", "Professional domain", { maxLength: 120 })}
          {textField("languages", "Languages", { maxLength: 480, hint: "Separate languages with commas, for example English, Kannada." })}
        </>}
        {step === 3 && <fieldset className="space-y-4">
          <legend className="text-muted">Pick at least three things you enjoy.</legend>
          {choices("interests", interests)}
          <p className="text-sm text-muted">{values.interests.length} selected · Up to 12</p>
        </fieldset>}
        {step === 4 && <>
          {dropdown("intention", "What brings you to Mutuals?", Object.entries(intentions) as [ProfileValues["intention"], string][])}
          {dropdown("connection", "Connection preferences", values.intention === "friendship_only" ? [["friends", "Friendship"]] : [
            ["friends", "Friendship"], ["dating", "Dating"], ["both", "Friendship and dating"],
          ])}
          <div className="grid grid-cols-2 gap-3">
            {textField("minimumAge", "Preferred minimum age", { maxLength: 3, inputMode: "numeric" })}
            {textField("maximumAge", "Preferred maximum age", { maxLength: 3, inputMode: "numeric" })}
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Preferred genders</legend>
            <p className="text-sm text-muted">Leave all unselected to meet people of any gender.</p>
            {choices("preferredGenders", genders)}
          </fieldset>
          {onboarding && <fieldset className="space-y-3 border-t border-border pt-4">
            <legend className="sr-only">Consent</legend>
            {([["guidelines", "/terms", "community guidelines and terms"], ["privacy", "/privacy", "privacy policy"]] as const)
              .map(([key, href, text]) => <div key={key}>
                <div className="flex items-start gap-2">
                  <input id={key} type="checkbox" checked={values[key]} onChange={(event) => change(key, event.target.checked)}
                    aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `${key}-error` : undefined}
                    className="mt-1 size-4 shrink-0 accent-primary" required />
                  <div className="text-sm"><label htmlFor={key}>I accept the {text}.</label>{" "}<Link target="_blank" href={href} className="font-semibold underline">Read policy (opens in a new tab)</Link></div>
                </div>
                {errors[key] && <p id={`${key}-error`} className="mt-1 text-sm text-destructive">{errors[key]}</p>}
              </div>)}
          </fieldset>}
        </>}
      </fieldset>
      {failure && <div className="mt-5"><ErrorMessage>{failure}</ErrorMessage></div>}
      {notice && <p className="mt-5 text-sm text-primary" role="status">{notice}</p>}
      <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-border pt-5">
        {onboarding && step > 1 && <Button variant="ghost" type="button" disabled={busy} onClick={() => persist(step - 1)}><ArrowLeft aria-hidden="true" /> Back</Button>}
        {onboarding
          ? <Button variant="outline" type="button" disabled={busy} onClick={() => persist(step, true)}>Save progress</Button>
          : <Button variant="outline" asChild><Link href="/dashboard/profile">Cancel</Link></Button>}
        <Button className="sm:ml-auto" type="submit" disabled={busy}>
          {saving ? "Saving…" : onboarding ? (step === 4 ? "Finish profile" : "Next") : "Save changes"}
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </form>
  </div>;
}
