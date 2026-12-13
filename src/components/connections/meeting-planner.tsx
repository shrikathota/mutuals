"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarDays, Coffee, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { meetingDetail, meetingReason, type MeetingItem, type MeetingPreferences } from "@/lib/ai/meeting-schema";
import { setAiConsent } from "@/lib/ai/consent-client";
import { updateMeeting } from "@/lib/ai/meeting-actions";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const control = "block min-h-11 w-full rounded-lg border border-border bg-background px-3";
type Ranking = { items: MeetingItem[]; source: string };

export function MeetingPlanner({ connection, prefs, rankings, consent, saved }: {
  connection: string; prefs: MeetingPreferences; rankings: Ranking | null; consent: boolean; saved: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [ai, setAi] = useState(consent);
  const [result, setResult] = useState(rankings);
  const [notice, setNotice] = useState("");
  const [limit, setLimit] = useState(5);
  const [city, setCity] = useState(prefs.city);
  const [savedIds, setSavedIds] = useState(saved);

  function action(operation: "rank" | "save" | "remove" | "share" | "city", item?: string) {
    start(async () => {
      setNotice("");
      try {
        const response = await updateMeeting({
          connection, preferences: operation === "city" ? { ...prefs, city } : prefs, operation, item, key: crypto.randomUUID(),
        });
        if ("error" in response && response.error) setNotice(response.error);
        else if ("items" in response && response.items && response.source) setResult({ items: response.items, source: response.source });
        else if (operation === "share") setNotice("Shared in your private conversation.");
        else if (operation === "city") setNotice("Meeting city saved. You’ll see an agreement when both of you choose the same city.");
        else if (item) setSavedIds((previous) => operation === "save" ? [...previous, item] : previous.filter((id) => id !== item));
      } catch { setNotice("Could not update your plan. Try again."); }
    });
  }

  return <div className="space-y-5">
    <details open className="rounded-2xl border border-border bg-card p-4">
      <summary className="cursor-pointer font-semibold text-primary">Change preferences</summary>
      <form method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-semibold">Meeting city<input name="city" required maxLength={70} className={control}
          value={city} onChange={(event) => setCity(event.target.value)} /></label>
        <label className="text-sm font-semibold">Public area<input name="area" maxLength={70} className={control} defaultValue={prefs.area} /></label>
        <label className="text-sm font-semibold">Activity<select name="activity" className={control} defaultValue={prefs.activity}>
          <option value="any">Any activity</option><option value="coffee">Coffee</option><option value="food">Food</option>
          <option value="activities">Fun activities</option><option value="casual">Casual hangout</option>
        </select></label>
        <label className="text-sm font-semibold">Meeting type<select name="intent" className={control} defaultValue={prefs.intent}>
          <option value="neutral">No preference</option><option>first date</option><option>platonic meetup</option>
        </select></label>
        <label className="text-sm font-semibold">Budget<select name="budget" className={control} defaultValue={prefs.budget}>
          <option value="any">Any price</option><option value="budget">Budget-friendly</option>
        </select></label>
        <label className="text-sm font-semibold">When<select name="timing" className={control} defaultValue={prefs.timing}>
          <option value="any">Any day</option><option value="weekend">Weekend plans</option>
        </select></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit">Find suggestions</Button>
          <Button type="button" variant="outline" disabled={pending || !city.trim()} onClick={() => action("city")}>Save as my meeting city</Button>
        </div>
      </form>
    </details>
    <section className="rounded-2xl border border-border bg-secondary p-4">
      <h2 className="text-xl">Optional Gemini ranking</h2>
      <p className="my-2 text-sm text-muted">Google Gemini can rank anonymous options using the activity, meeting type, budget and timing you choose here.</p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} variant="outline" onClick={() => start(async () => {
          const response = await setAiConsent("meeting_gemini", !ai);
          if ("error" in response) setNotice(response.error);
          else {
            setAi(response.granted);
            if (!response.granted) {
              setResult(rankings?.source === "Local suggestions" ? rankings : null);
              if (rankings?.source !== "Local suggestions") {
                window.location.reload();
                return;
              }
            }
            router.refresh();
          }
        })}>{ai ? "Withdraw ranking consent" : "Allow optional ranking"}</Button>
        {ai && <Button disabled={pending} onClick={() => action("rank")}>Rank with Gemini</Button>}
      </div>
    </section>
    <p role="status" className="text-sm text-muted">{notice || (pending ? "Updating your plan…" : result?.source)}</p>
    {result?.items.length ? <div className="grid gap-3 md:grid-cols-2">
      {[...result.items].sort((a, b) => Number(savedIds.includes(b.id)) - Number(savedIds.includes(a.id))).slice(0, limit).map((item) => {
        const link = meetingDetail(item);
        const isSaved = savedIds.includes(item.id);
        return <article className="space-y-3 rounded-2xl border border-border bg-card p-4" key={item.id}>
          <p className="text-sm font-semibold text-primary">{item.kind === "experience" ? <CalendarDays className="mr-1 inline size-4" aria-hidden="true" /> : <Coffee className="mr-1 inline size-4" aria-hidden="true" />}
            {item.category} {item.is_demo && "· Demonstration"}</p>
          <h2 className="text-xl">{item.title}</h2>
          <p className="text-sm text-muted"><MapPin className="mr-1 inline size-4" aria-hidden="true" />{[item.locality, item.city].filter(Boolean).join(", ")}</p>
          <p className="text-sm">{money.format(item.price_paise / 100)} {item.kind === "experience" ? "per ticket" : "estimated for two · 10% member discount"}</p>
          {item.starts_at && <time className="text-sm" dateTime={item.starts_at}>{when.format(new Date(item.starts_at))} IST</time>}
          <p>{meetingReason(item, prefs.intent)}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Link className="px-2 text-sm font-semibold underline" href={link}>View details</Link>
            <Button asChild variant="outline"><Link href={item.kind === "experience" ? link + "/checkout" : link + "#reserve"}>{item.kind === "experience" ? "Book experience" : "Reserve a table"}</Link></Button>
            <Button variant="ghost" disabled={pending} onClick={() => action(isSaved ? "remove" : "save", item.id)}>{isSaved ? "Remove saved" : "Save for later"}</Button>
            <Button variant="ghost" disabled={pending} onClick={() => {
              if (window.confirm("Share this suggestion in your private conversation?")) action("share", item.id);
            }}>Share in chat</Button>
          </div>
        </article>;
      })}
    </div> : <p className="rounded-xl border border-border bg-card p-4">{result ? "No available options fit these preferences. Try another city or broaden your search." : "Meeting suggestions are temporarily unavailable."}</p>}
    {result && result.items.length > limit && <Button variant="outline" onClick={() => setLimit(limit + 5)}>Show more suggestions</Button>}
  </div>;
}
