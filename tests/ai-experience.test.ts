import assert from "node:assert/strict";
import { aiConsentInput, isSameOriginConsentRequest } from "../src/lib/ai/consent";
import { test } from "node:test";
import { dailyLibrary, fallbackPlan, renderHost } from "../src/lib/ai/host-plan";
import { assistantContext, readTashaReply, TashaRefusal, tashaEvent, tashaInput } from "../src/lib/ai/tasha-schema";
import { candidateOrder, meetingPreferences, shortlist, type MeetingItem } from "../src/lib/ai/meeting-schema";

test("AI consent accepts explicit false and refuses cross-origin writes", () => {
  const origin = "https://mutuals.example";
  const request = (headers: HeadersInit) => new Request(origin + "/api/account/ai-consent", { method: "POST", headers });
  assert.deepEqual(aiConsentInput.parse({ scope: "tasha_gemini", decision: false }), { scope: "tasha_gemini", decision: false });
  assert.equal(aiConsentInput.safeParse({ scope: "tasha_gemini", decision: false, user_id: "another-user" }).success, false);
  assert.equal(isSameOriginConsentRequest(request({ "sec-fetch-site": "same-origin", origin: "null" })), true);
  assert.equal(isSameOriginConsentRequest(request({ "sec-fetch-site": "cross-site", origin: "null" })), false);
  assert.equal(isSameOriginConsentRequest(request({ "sec-fetch-site": "same-site", origin: "https://other.mutuals.example" })), false);
  assert.equal(isSameOriginConsentRequest(request({ origin })), true);
  assert.equal(isSameOriginConsentRequest(request({})), false);
});

test("welcome only names approved overlaps and gives five different prompts", () => {
  const copy = renderHost(fallbackPlan("fixture"), [
    { kind: "activity", label: "Filter coffee", member_count: 3 },
    { kind: "language", label: "Unapproved label", member_count: 4 },
  ]);
  assert.match(copy.welcome, /filter coffee/i);
  assert.doesNotMatch(copy.welcome, /unapproved/i);
  assert.match(copy.welcome, /next five days/);
  assert.equal(new Set(copy.activities.map(({ prompt }) => prompt)).size, 5);
  assert.equal(dailyLibrary[3].title, "Make a plan together");
  assert.match(copy.activities[4].instructions, /privat.*five/i);
});

test("Tasha validates input, bounded context and streaming frame shapes", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  assert.equal(tashaInput.safeParse({ conversation: id, requestId: id, message: " ", role: "assistant" }).success, false);
  assert.equal(tashaInput.safeParse({ conversation: id, requestId: id, message: "x".repeat(2001) }).success, false);
  const context = assistantContext(Array.from({ length: 10 }, () => ({ user: "x".repeat(2000), assistant: "y".repeat(4000) })), "follow-up");
  assert.equal(context.length, 13);
  assert.equal(context[0].parts[0].text.length, 1200);
  assert.deepEqual(context.at(-1), { role: "user", parts: [{ text: "follow-up" }] });
  assert.equal(tashaEvent.safeParse({ type: "done" }).success, true);
  assert.equal(tashaEvent.safeParse({ type: "text", text: 42 }).success, false);
});

test("meeting rankings reject duplicates and unknown slots; local preferences filter inventory", () => {
  assert.equal(candidateOrder([2, 1, 3], 3).success, true);
  assert.equal(candidateOrder([1, 1, 2], 3).success, false);
  assert.equal(candidateOrder([1, 3], 2).success, false);
  const base: MeetingItem = { id: "cafe", kind: "cafe", city: "Chennai", locality: "Sample area", title: "Sample café",
    category: "cafe", price_paise: 35000, starts_at: null, is_demo: true };
  const items: MeetingItem[] = [base, { ...base, id: "expensive", kind: "restaurant", category: "restaurant", price_paise: 160000 }];
  assert.deepEqual(shortlist(items,
    meetingPreferences.parse({ city: "Chennai", activity: "coffee", budget: "budget", area: "sample" })).map(({ id }) => id), ["cafe"]);
});

test("mocked Gemini text streams incrementally and rejects refusals and interrupted replies", async () => {
  async function* response() {
    yield { text: "Hi" };
    yield { text: " there", candidates: [{ finishReason: "STOP" }] };
  }
  const emitted: string[] = [];
  assert.equal(await readTashaReply(response(), new AbortController().signal, (text) => emitted.push(text)), "Hi there");
  assert.deepEqual(emitted, ["Hi", " there"]);
  async function* refused() { yield { promptFeedback: { blockReason: "SAFETY" } }; }
  await assert.rejects(readTashaReply(refused(), new AbortController().signal, () => {}), TashaRefusal);
  async function* failed() { yield { text: "First fragment" }; throw new Error("network failure"); }
  await assert.rejects(readTashaReply(failed(), new AbortController().signal, () => {}), /network failure/);
  const stop = new AbortController();
  await assert.rejects(readTashaReply(response(), stop.signal, () => stop.abort()), { name: "AbortError" });
});
