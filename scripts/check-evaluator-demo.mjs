import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key, SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  MUTUALS_DEMO_PASSWORD: password, MUTUALS_DEMO_ADMIN_PASSWORD: adminPassword, MUTUALS_DEMO_MODE: demo } = process.env;
assert(demo === "true" && url && key && serviceKey && password && adminPassword, "Use a disposable seeded demo project.");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, serviceKey, options);

async function value(request) {
  const result = await request;
  assert.equal(result.error?.code, undefined, "Supabase request failed");
  return result.data;
}

assert.equal(await value(service.rpc("demo_workspace_ready")), true);
async function signIn(email, secret) {
  const client = createClient(url, key, options);
  await value(client.auth.signInWithPassword({ email, password: secret }));
  return client;
}
const [operator, member, otherCity, queued] = await Promise.all([
  signIn("admin@mutuals-demo.example", adminPassword),
  signIn("seat1@mutuals-demo.example", password),
  signIn("seat7@mutuals-demo.example", password),
  signIn("seat13@mutuals-demo.example", password),
]);
const scenarios = () => value(operator.rpc("evaluator_scenarios"));
const before = await scenarios();
assert.equal(before.length, 2);
const bengaluru = before.find((table) => table.market === "bengaluru");
const chennai = before.find((table) => table.market === "chennai");
assert(bengaluru && chennai);
assert(before.every((table) => table.is_operator && !table.is_member));
const seats = (client, table) => value(client.rpc("my_table_seats", { target_table: table }));
const storedSeats = (table) => value(service.from("table_members").select("seat").eq("table_id", table));
assert.equal((await storedSeats(bengaluru.id)).length, 6);
assert.equal((await storedSeats(chennai.id)).length, 6);
const chennaiRoster = await seats(otherCity, chennai.id);
assert.deepEqual(await seats(member, chennai.id), []);
const bookings = await value(queued.rpc("my_experience_bookings"));
assert(bookings.some((item) => item.is_demo && item.status === "simulated_confirmed"));
assert.equal(await value(member.rpc("reset_evaluator_table", { target_table: bengaluru.id })), null);
assert.equal(await value(member.rpc("move_demo_table_to_picking", { target_table: bengaluru.id })), false);
assert.equal((await member.rpc("moderation_queue", { status_filter: "all" })).error?.code, "42501");
assert.equal((await value(member.rpc("my_account_export"))).account.email, "seat1@mutuals-demo.example");

const target = await value(operator.rpc("reset_evaluator_table", { target_table: bengaluru.id }));
assert.ok(target && target !== bengaluru.id);
const after = await scenarios();
assert.equal(after.find((table) => table.market === "chennai").id, chennai.id);
assert.deepEqual(await seats(otherCity, chennai.id), chennaiRoster);
assert.equal(after.find((table) => table.market === "bengaluru").phase, "active");
assert.equal((await seats(member, target)).length, 6);
assert.deepEqual(await value(queued.rpc("my_experience_bookings")), bookings);
console.log("PASS: only the separate operator can reset an exact synthetic scenario. Seat access, the other city, and synthetic receipts remain isolated.");
