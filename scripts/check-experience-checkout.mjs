import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
  SUPABASE_SERVICE_ROLE_KEY: serviceKey, MUTUALS_DEMO_PASSWORD: password, MUTUALS_DEMO_MODE: demo } = process.env;
const adminPassword = process.env.MUTUALS_DEMO_ADMIN_PASSWORD;
assert(demo === "true" && url && key && serviceKey && password && adminPassword, "Use a dedicated seeded demo workspace.");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, serviceKey, options);

async function value(request) {
  const result = await request;
  assert.equal(result.error?.code, undefined, "Supabase request failed");
  return result.data;
}

assert.equal(await value(service.rpc("demo_workspace_ready")), true);
async function member(seat) {
  const client = createClient(url, key, options);
  await value(client.auth.signInWithPassword({ email: `seat${seat}@mutuals-demo.example`, password }));
  return client;
}
const [first, second] = await Promise.all([3, 4].map(member));
const admin = createClient(url, key, options);
await value(admin.auth.signInWithPassword({ email: "admin@mutuals-demo.example", password: adminPassword }));
const event = (await value(first.rpc("experience_catalog", { category_filter: "tech" })))
  .find((item) => item.is_demo && item.title === "After the Standup");
assert(event && event.capacity === event.available_slots, "Use a fresh tech mixer for the capacity check.");
await value(service.from("experiences").update({ capacity: 1 }).eq("id", event.id).eq("is_demo", true));

const checkout = (client) => client.rpc("checkout_experience", {
  target_experience: event.id, request_key: randomUUID(), reviewed_price: event.price_paise,
});
const results = await Promise.all([checkout(first), checkout(second)]);
assert.equal(results.filter((result) => result.data && !result.error).length, 1);
assert.equal(results.filter((result) => result.error?.code === "22023").length, 1);
const winnerIndex = results.findIndex((result) => Boolean(result.data));
const winner = [first, second][winnerIndex];
const loser = [second, first][winnerIndex];
const booking = results[winnerIndex].data;
assert.equal(await value(checkout(winner)), booking);
assert.equal((await value(winner.rpc("my_experience_bookings"))).filter((item) => item.experience_id === event.id).length, 1);
assert.equal((await value(loser.rpc("my_experience_bookings"))).filter((item) => item.experience_id === event.id).length, 0);
assert.equal((await value(loser.rpc("experience_catalog", { target_id: event.id })))[0].available_slots, 0);
assert.equal((await loser.rpc("admin_business_metrics")).error?.code, "42501");
assert.equal((await value(admin.rpc("admin_business_metrics"))).demo, true);
console.log("PASS: separate authenticated sessions competed for one seat. Retry kept one booking, capacity reached zero, and admin analytics denied the ordinary member.");
