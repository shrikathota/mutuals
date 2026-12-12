"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { ErrorMessage } from "@/components/ui/states";
import { categories } from "@/lib/commerce/offers";
import { createHostEvent } from "@/lib/hosting/actions";
import { hostEventSchema, type HostEventInput } from "@/lib/validation/hosting";
import { FeeBreakdown } from "./fee-breakdown";

type Fields = Omit<HostEventInput, "requestId">;
const field = "mt-2 block w-full rounded-xl border border-border bg-card px-3.5 py-3 text-base aria-invalid:border-destructive";

export function EventForm({ defaults }: { defaults: { city: string; address: string } }) {
  const router = useRouter();
  // One key per form instance makes a retried submission return the event it already created.
  const [requestId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState("");
  const { register, handleSubmit, control, setError: setFieldError, formState: { errors, isSubmitting } } = useForm<Fields>({
    defaultValues: { city: defaults.city, address: defaults.address, capacity: 10, priceRupees: 200, category: "community" },
  });
  const [price, capacity] = useWatch({ control, name: ["priceRupees", "capacity"] });

  const onSubmit = handleSubmit(async (values) => {
    setError("");
    const parsed = hostEventSchema.safeParse({ ...values, requestId });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && key !== "requestId") setFieldError(key as keyof Fields, { message: issue.message }, { shouldFocus: true });
      }
      return;
    }
    try {
      const result = await createHostEvent(parsed.data);
      if (result.error || !result.id) return setError(result.error ?? "Could not create the event.");
      router.replace(`/host/events/${result.id}?created=1`);
    } catch {
      setError("Could not reach Mutuals. You can safely try again.");
    }
  });

  return <form className="space-y-5" method="post" onSubmit={onSubmit} noValidate>
    <FormField id="title" label="Event title" required maxLength={150} error={errors.title?.message} {...register("title")} />
    <div className="space-y-2">
      <label htmlFor="description" className="block text-sm font-semibold">Description</label>
      <textarea id="description" rows={4} maxLength={2400} className={field} aria-invalid={Boolean(errors.description)}
        aria-describedby={errors.description ? "description-error" : undefined} {...register("description")} />
      {errors.description && <p id="description-error" className="text-sm text-destructive">{errors.description.message}</p>}
    </div>
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <label htmlFor="category" className="block text-sm font-semibold">Category</label>
        <select id="category" className={field} aria-invalid={Boolean(errors.category)} {...register("category")}>
          {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        {errors.category && <p className="mt-2 text-sm text-destructive">{errors.category.message}</p>}
      </div>
      <FormField id="startsAt" label="Date and time (IST)" type="datetime-local" required error={errors.startsAt?.message} {...register("startsAt")} />
    </div>
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField id="venue" label="Venue name" required maxLength={160} error={errors.venue?.message} {...register("venue")} />
      <FormField id="city" label="City" required maxLength={100} error={errors.city?.message} {...register("city")} />
    </div>
    <FormField id="address" label="Venue address" required maxLength={300} hint="Shown to members on the event page. Choose a public or verified venue."
      error={errors.address?.message} {...register("address")} />
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField id="capacity" label="Capacity (tickets)" type="number" min={1} max={1000} step={1} required inputMode="numeric"
        error={errors.capacity?.message} {...register("capacity", { valueAsNumber: true })} />
      <FormField id="priceRupees" label="Ticket price (₹)" type="number" min={49} max={5000} step={1} required inputMode="numeric"
        hint="₹49 to ₹5,000 per ticket." error={errors.priceRupees?.message} {...register("priceRupees", { valueAsNumber: true })} />
    </div>
    <section aria-labelledby="fees-title" className="space-y-2">
      <h2 id="fees-title" className="text-xl">Fee breakdown</h2>
      <FeeBreakdown pricePaise={Math.round(Number(price) * 100)} capacity={Math.floor(Number(capacity))} />
    </section>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Publishing…" : "Publish event"}</Button>
  </form>;
}
