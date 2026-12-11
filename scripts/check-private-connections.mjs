import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
  SUPABASE_SERVICE_ROLE_KEY: serviceKey, MUTUALS_DEMO_PASSWORD: password, MUTUALS_DEMO_MODE: demo } = process.env;
const adminPassword = process.env.MUTUALS_DEMO_ADMIN_PASSWORD;
assert(demo === "true" && url && key && serviceKey && password && adminPassword, "Use a separate, fresh demo workspace and its seed credentials.");
const config = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, serviceKey, config);

async function value(request) {
  const result = await request;
  assert.equal(result.error?.code, undefined, "Supabase request failed");
  return result.data;
}

assert.equal(await value(service.rpc("demo_workspace_ready")), true, "The workspace must be marked synthetic.");

async function member(seat) {
  const client = createClient(url, key, config);
  const { user } = await value(client.auth.signInWithPassword({ email: `seat${seat}@mutuals-demo.example`, password }));
  return { client, user };
}

const [evaluator, first, second, unrelated] = await Promise.all([1, 3, 4, 5].map(member));
const tables = await value(evaluator.client.rpc("my_table_history"));
const table = tables.find((item) => item.is_demo && ["active", "forming", "picking"].includes(item.phase) && !item.left_at);
assert(table, "Seed an open synthetic Table before running the check.");
if (table.phase !== "picking") {
  const operator = createClient(url, key, config);
  await value(operator.auth.signInWithPassword({ email: "admin@mutuals-demo.example", password: adminPassword }));
  assert.equal(await value(operator.rpc("move_demo_table_to_picking", { target_table: table.id })), true);
}
const cards = (member) => value(member.client.rpc("my_connection_cards"));
const picks = (member, chosen_seats) => value(member.client.rpc("submit_private_picks", { target_table: table.id, chosen_seats }));
assert.equal((await cards(first)).length, 0, "Use fresh synthetic seats 3 and 4 for this check.");
assert.equal((await cards(second)).length, 0, "Use fresh synthetic seats 3 and 4 for this check.");
assert.deepEqual(await Promise.all([picks(first, [4]), picks(second, [3])]), [true, true]);
const [firstCards, secondCards] = await Promise.all([cards(first), cards(second)]);
assert.equal(firstCards.length, 1);
assert.equal(secondCards.length, 1);
const match = firstCards[0].id;
assert.equal(secondCards[0].id, match);
assert.deepEqual(await Promise.all([picks(first, [4]), picks(second, [3])]), [true, true]);
assert.equal((await cards(first)).length, 1);
const notifications = (member) => value(member.client.from("notifications").select("id").eq("kind", "mutual_match"));
assert.equal((await notifications(first)).length, 1);
assert.equal((await notifications(second)).length, 1);
const access = { target_match: match };
assert.equal((await unrelated.client.from("private_picks").select("id")).error?.code, "42501");
assert.deepEqual(await value(unrelated.client.rpc("read_private_feed", access)), []);
assert.equal(await value(unrelated.client.rpc("my_live_connection_topic", access)), null);
assert.equal(await value(unrelated.client.rpc("send_private_message", { ...access, message: "Outside the match", client_request: randomUUID() })), false);
assert.equal(await value(first.client.rpc("close_connection", { ...access, operation: "block" })), true);
assert.deepEqual(await cards(second), []);
assert.equal(await value(second.client.rpc("my_live_connection_topic", access)), null);
assert.equal(await value(second.client.rpc("send_private_message", { ...access, message: "After a block", client_request: randomUUID() })), false);
console.log("PASS: concurrent reciprocal submissions and retries produce one match and one notification per participant. Unrelated users and blocked peers have no conversation access.");
