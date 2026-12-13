import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const first = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const outsider = "00000000-0000-4000-8000-000000000003";
const administrator = "00000000-0000-4000-8000-000000000004";
const group = "00000000-0000-4000-8000-000000000010";
const experience = "00000000-0000-4000-8000-000000000020";
const request = "00000000-0000-4000-8000-000000000030";
const poll = "00000000-0000-4000-8000-000000000040";
const newMember = "00000000-0000-4000-8000-000000000050";
const migrations = new URL("../supabase/migrations/", import.meta.url);

test("migrations, data invariants, and row-level authorization", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());

  // Minimal Supabase-provided roles, user identity table and auth.uid() API.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, banned_until timestamptz,
      raw_user_meta_data jsonb, created_at timestamptz not null default now());
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    grant usage on schema auth to authenticated, service_role;
    create schema storage;
    create table storage.buckets (
      id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
    );
    create table storage.objects (bucket_id text references storage.buckets, name text, primary key (bucket_id, name));
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated;
    grant select, insert, update on storage.objects to authenticated;
    create schema realtime;
    create table realtime.messages (extension text, payload jsonb, event text, topic text, private boolean);
    alter table realtime.messages enable row level security;
    grant usage on schema realtime to authenticated;
    grant select on realtime.messages to authenticated;
    create function realtime.topic() returns text language sql stable as
      'select current_setting(''request.realtime.topic'', true)';
    create function realtime.send(jsonb, text, text, boolean) returns void language sql as
      'insert into realtime.messages values (''broadcast'', $1, $2, $3, $4)';
  `);
  for (const file of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
    await db.exec(await readFile(new URL(file, migrations), "utf8"));
  }
  await t.test("demo operator can revisit every day without replacing the Table", async () => {
    await db.exec("begin");
    try {
      await db.exec(await readFile(new URL("../demo/enable.sql", migrations), "utf8"));
      await db.exec(`
        insert into auth.users (id,email,email_confirmed_at)
          select gen_random_uuid(),'seat' || n || '@mutuals-demo.example',now() from generate_series(1,14) n;
        insert into auth.users (id,email,email_confirmed_at) values ('${administrator}','admin@mutuals-demo.example',now());
        select seed_demo_table();
        set local role authenticated;
        set local request.jwt.claim.sub = '${administrator}';
      `);
      const id = (await db.query<{id: string}>("select id from evaluator_scenarios() where market = 'bengaluru'")).rows[0].id;
      for (const day of [5, 1, 2, 3, 4, 5]) {
        assert.deepEqual((await db.query("select ai_lab_day($1,$2) as changed", [id, day])).rows, [{ changed: true }]);
        assert.deepEqual((await db.query("select day from ai_lab_hosts() where table_id = $1", [id])).rows, [{ day }]);
      }
    } finally {
      await db.exec("rollback");
    }
  });
  await db.exec(`
    insert into auth.users (id, email_confirmed_at)
      values ('${first}', now()), ('${second}', now()), ('${outsider}', now()), ('${administrator}', now());
    update profiles set display_name = 'Synthetic member', age = 25, gender = 'unspecified',
      current_city = 'Test City', hometown = 'Test Town', graduation_year = 2022, college = 'Test College',
      professional_domain = 'Test Domain', biography = 'Synthetic profile', photo_path = 'synthetic/photo',
      onboarding_completed_at = now();
    insert into user_roles (user_id, role) values ('${administrator}', 'admin');
    insert into user_preferences (user_id, connection_intents)
      values ('${first}', '{friendship}'), ('${second}', '{friendship}');
    insert into tables (id, market, cycle_start, status, opens_at, picks_open_at, closes_at)
      values ('${group}', 'Test City', current_date, 'picking',
        now() - interval '100 hours', now() - interval '4 hours', now() + interval '20 hours');
    insert into table_members (table_id, user_id, cycle_start, seat)
      values ('${group}', '${first}', current_date, 1), ('${group}', '${second}', current_date, 2);
    insert into experiences (id, title, description, city, venue, starts_at, capacity, price_paise, is_published)
      values ('${experience}', 'Test mixer', 'Synthetic event', 'Test City', 'Test venue',
        now() + interval '48 hours', 1, 24900, true);
    insert into table_polls (id, table_id, day, question, options)
      values ('${poll}', '${group}', 5, 'Test question?', '{First,Second}');
  `);

  async function as(role: "anon" | "authenticated" | "service_role", user = "") {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
    await db.exec(`set role ${role}`);
  }
  async function count(table: string) {
    return Number((await db.query<{ total: number }>(`select count(*) as total from public.${table}`)).rows[0].total);
  }

  await t.test("Tasha consent, private ownership, server-only generation and retry are enforced", async () => {
    const reply = "Synthetic answer";
    await as("authenticated", first);
    assert.equal((await db.query<{ id: string | null }>("select manage_tasha('create') as id")).rows[0].id, null);
    await db.query("select my_ai_consent('tasha_gemini',true)");
    const chat = (await db.query<{ id: string }>("select manage_tasha('create') as id")).rows[0].id;
    assert.equal(await count("ai_conversations"), 1);
    await assert.rejects(db.query("select begin_tasha($1,$2,$3,$4,5)", [first, chat, request, "first question"]), /permission denied/);
    await as("service_role");
    const begin = async (key: string) => (await db.query<{ claim: { status: string; lease?: string } }>(
      "select begin_tasha($1,$2,$3,$4,2) as claim", [first, chat, key, "first question"])).rows[0].claim;
    const started = await begin(request);
    assert.equal(started.status, "running");
    assert.equal((await begin(request)).status, "busy");
    assert.equal((await db.query<{ finished: boolean }>("select finish_tasha($1,$2,$3,$4) as finished", [first, chat, request, started.lease])).rows[0].finished, true);
    const retry = await begin(request);
    assert.equal(retry.status, "running");
    assert.notEqual(retry.lease, started.lease);
    assert.equal((await db.query<{ finished: boolean }>("select finish_tasha($1,$2,$3,$4,$5) as finished",
      [first, chat, request, retry.lease, reply])).rows[0].finished, true);
    assert.equal((await begin(request)).status, "completed");
    assert.equal((await begin(poll)).status, "limited");
    await as("authenticated", outsider);
    assert.equal(await count("ai_messages"), 0);
    assert.equal((await db.query<{ id: string | null }>("select manage_tasha('delete',$1) as id", [chat])).rows[0].id, null);
    await as("authenticated", first);
    assert.equal(await count("ai_messages"), 2);
    await db.query("select my_ai_consent('tasha_gemini',false)");
    await as("service_role");
    assert.equal((await begin(poll)).status, "denied");
    await as("authenticated", first);
    await db.query("select manage_tasha('clear')");
    assert.equal(await count("ai_messages"), 0);
  });

  await t.test("AI Lab denies ordinary members and admins outside a demo project", async () => {
    await as("authenticated", first);
    assert.equal((await db.query<{ allowed: boolean }>("select ai_lab_day($1,4) as allowed", [group])).rows[0].allowed, false);
    await as("authenticated", administrator);
    assert.equal((await db.query("select * from ai_lab_status()")).rows.length, 0);
    assert.equal((await db.query<{ id: string | null }>("select ai_lab_create('chennai') as id")).rows[0].id, null);
    await as("authenticated", first);
    assert.equal((await db.query("select * from meeting_inventory($1,'Test City')", [request])).rows.length, 0);
    await db.exec("reset role");
  });

  await t.test("all application tables use RLS and profile fields are private", async () => {
    const result = await db.query<{ relrowsecurity: boolean }>(
      "select relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    );
    assert.equal(result.rows.length, 33);
    assert(result.rows.every((row) => row.relrowsecurity));
    await as("anon");
    await assert.rejects(db.query("select * from profiles"), { code: "42501" });
    await as("authenticated", first);
    assert.equal(await count("profiles"), 1);
    assert.equal((await db.query("update profiles set display_name = 'Updated' where user_id = $1", [second])).affectedRows, 0);
    assert.equal((await db.query("update profiles set display_name = 'Updated' where user_id = $1", [first])).affectedRows, 1);
    await assert.rejects(db.query("update profiles set age = 17 where user_id = $1", [first]), { code: "23514" });
    await assert.rejects(db.query("update profiles set onboarding_completed_at = now()"), { code: "42501" });
    await assert.rejects(db.query("insert into user_roles (user_id, role) values ($1, 'admin')", [first]), { code: "42501" });
  });

  await t.test("membership and voting constraints apply to Table activity", async () => {
    await as("service_role");
    const seat = "insert into table_members (table_id, user_id, cycle_start, seat) values ($1, $2, current_date, $3)";
    await assert.rejects(db.query(seat, [group, first, 3]), { code: "23505" });
    await assert.rejects(db.query(seat, [group, outsider, 7]), { code: "23514" });
    await as("authenticated", first);
    await db.query("insert into table_messages (table_id, sender_id, body) values ($1, $2, 'Hello')", [group, first]);
    const vote = "insert into poll_votes (poll_id, table_id, voter_id, option_index) values ($1, $2, $3, $4)";
    await assert.rejects(db.query(vote, [poll, group, first, 3]), { code: "42501" });
    await db.query(vote, [poll, group, first, 2]);
    await assert.rejects(db.query(vote, [poll, group, first, 1]), { code: "23505" });
    await as("authenticated", second);
    assert.equal(await count("table_messages"), 1);
    await as("authenticated", outsider);
    assert.equal(await count("table_messages"), 0);
    await assert.rejects(db.query("insert into table_messages (table_id, sender_id, body) values ($1, $2, 'Hello')",
      [group, outsider]), { code: "42501" });
    await as("authenticated", first);
    await assert.rejects(db.query("insert into blocked_users (blocker_id, blocked_id) values ($1, $2)", [first, outsider]), { code: "42501" });
    assert.equal((await db.query<{ ok: boolean }>("select block_table_member($1, 2) as ok", [group])).rows[0].ok, true);
    await as("authenticated", second);
    await assert.rejects(db.query("insert into table_messages (table_id, sender_id, body) values ($1, $2, 'Hello')",
      [group, second]), { code: "42501" });
    await assert.rejects(db.query("insert into private_picks (table_id, picker_id, target_id) values ($1, $2, $3)",
      [group, second, first]), { code: "42501" });
    await as("authenticated", first);
    await db.query("delete from blocked_users where blocked_id = $1", [second]);
  });

  await t.test("Day 5 requests stay private, declines stay silent, and reciprocal requests connect once", async () => {
    const submit = async (seats: number[]) =>
      (await db.query<{ saved: boolean }>("select submit_private_picks($1, $2) as saved", [group, seats])).rows[0].saved;
    const options = () => db.query<{ seat: number; biography: string | null; selected: boolean; shared_overlaps: string[] }>(
      "select * from my_pick_options($1)", [group],
    );
    const connections = () => db.query<{ id: string }>("select id from my_connection_cards()");
    const requests = () => db.query<{ id: string; display_name: string }>("select * from my_connection_requests()");

    await as("service_role");
    await db.query(`update tables set status = 'active', opens_at = now() - interval '72 hours',
      picks_open_at = now() + interval '24 hours', closes_at = now() + interval '48 hours' where id = $1`, [group]);
    await as("authenticated", first);
    assert.equal(await submit([2]), false);
    assert.equal((await options()).rows.length, 0);
    await as("service_role");
    await db.query(`update tables set status = 'picking', opens_at = now() - interval '100 hours',
      picks_open_at = now() - interval '4 hours', closes_at = now() + interval '20 hours' where id = $1`, [group]);
    await db.query("insert into user_interests (user_id, interest) values ($1, 'Badminton'), ($2, 'badminton')", [first, second]);

    await as("authenticated", first);
    assert.equal(await submit([1]), false);
    assert.equal(await submit([3]), false);
    assert.equal(await submit([2, 2]), false);
    assert.equal(await submit([]), true);
    assert.equal(await submit([2]), true);
    assert.equal(await submit([2]), true);
    assert.deepEqual((await options()).rows.map(({ seat, selected, biography, shared_overlaps }) =>
      ({ seat, selected, biography, shared_overlaps })), [{ seat: 2, selected: true, biography: null, shared_overlaps: [] }]);
    await assert.rejects(db.query("select * from private_picks"), { code: "42501" });
    await assert.rejects(db.query("select record_mutual_match($1, $2, $3)", [group, first, second]), { code: "42501" });

    await as("authenticated", second);
    assert.equal((await options()).rows[0].selected, false);
    assert.equal((await connections()).rows.length, 0);
    assert.equal((await requests()).rows.length, 1);
    assert.equal(await count("notifications"), 1);
    await assert.rejects(db.query("select * from private_picks"), { code: "42501" });

    await as("authenticated", outsider);
    assert.equal(await submit([1]), false);
    assert.equal((await options()).rows.length, 0);
    await assert.rejects(db.query("select * from private_picks"), { code: "42501" });
    await as("authenticated", administrator);
    await assert.rejects(db.query("select * from private_picks"), { code: "42501" });
    await as("service_role");
    await assert.rejects(db.query("select * from private_picks"), { code: "42501" });
    await db.query("update user_preferences set minimum_age = 26 where user_id = $1", [second]);

    await as("authenticated", first);
    assert.equal((await db.query<{ ok: boolean }>("select block_table_member($1, 2) as ok", [group])).rows[0].ok, true);
    await as("authenticated", second);
    assert.equal(await submit([1]), false);
    assert.equal((await options()).rows.length, 0);
    await as("authenticated", first);
    await db.query("delete from blocked_users where blocked_id = $1", [second]);
    await as("authenticated", second);
    assert.equal((await requests()).rows.length, 0);
    assert.equal(await count("notifications"), 0);
    assert.equal(await submit([1]), true);
    assert.equal((await connections()).rows.length, 0);
    await as("service_role");
    await db.query(`update user_preferences set minimum_age = 18, connection_intents = '{dating}',
      relationship_intents = case when user_id = $1 then '{long_term}'::public.relationship_intent[] else '{open_to_explore}'::public.relationship_intent[] end
      where user_id in ($1, $2)`, [first, second]);
    await as("authenticated", second);
    assert.equal(await submit([1]), true);
    assert.equal((await connections()).rows.length, 0);
    await as("service_role");
    await db.query("update user_preferences set relationship_intents = '{long_term}' where user_id = $1", [second]);
    await as("authenticated", second);
    await db.query("insert into member_settings (user_id, share_profile_summary, share_table_overlaps) values ($1, true, true) on conflict (user_id) do update set share_profile_summary = true, share_table_overlaps = true", [second]);
    // Withdraw this member's own request so only the request from seat 1 is waiting.
    assert.equal(await submit([]), true);
    const incoming = (await requests()).rows;
    assert.equal(incoming.length, 1);
    const answer = async (accept: boolean) => (await db.query<{ result: string | null }>(
      "select answer_connection_request($1, $2) as result", [incoming[0].id, accept])).rows[0].result;
    assert.equal(await answer(false), incoming[0].id);
    assert.equal(await answer(false), incoming[0].id);
    assert.equal(await answer(true), null);
    assert.equal((await requests()).rows.length, 0);
    assert.equal(await count("notifications"), 0);
    await as("authenticated", first);
    assert.equal(await answer(true), null);
    assert.equal(await count("notifications"), 0);
    assert.equal((await options()).rows[0].selected, true);
    assert.equal(await submit([]), true);
    assert.equal((await options()).rows[0].selected, false);
    assert.equal(await submit([2]), true);
    assert.equal((await options()).rows[0].selected, true);
    await as("authenticated", second);
    assert.equal((await requests()).rows.length, 0);
    assert.equal(await count("notifications"), 0);
    // Requesting someone who already asked for you connects you both at once.
    assert.equal(await submit([1]), true);
    assert.equal(await submit([1]), true);
    const match = (await connections()).rows[0].id;
    assert.equal(await count("mutual_matches"), 1);
    assert.equal(await count("notifications"), 2);
    await as("authenticated", first);
    await db.query("insert into member_settings (user_id, share_table_overlaps) values ($1, true) on conflict (user_id) do update set share_table_overlaps = true", [first]);
    assert.equal((await connections()).rows[0].id, match);
    assert.equal(await count("notifications"), 2);
    const detail = await db.query<{ shared_overlaps: string[]; profiles: { biography: string }[] }>("select * from my_connection_detail($1)", [match]);
    assert.deepEqual(detail.rows[0].shared_overlaps, ["Activity: Badminton"]);
    assert.equal(detail.rows[0].profiles[1].biography, "Synthetic profile");

    const send = async (body: string) => (await db.query<{ sent: boolean }>(
      "select send_private_message($1, $2, $3) as sent", [match, body, request],
    )).rows[0].sent;
    const topic = () => db.query<{ topic: string | null }>("select my_live_connection_topic($1) as topic", [match]);
    const feed = () => db.query("select * from read_private_feed($1)", [match]);
    assert.equal(await send("   "), false);
    assert.equal(await send("a".repeat(2001)), false);
    assert.equal(await send("Hello"), true);
    assert.equal(await send("Hello"), true);
    assert.equal(await count("direct_messages"), 1);
    await assert.rejects(db.query("insert into direct_messages (match_id, sender_id, body) values ($1, $2, 'Hello')",
      [match, first]), { code: "42501" });
    const ownTopic = (await topic()).rows[0].topic;
    await db.query("select set_config('request.realtime.topic', $1, false)", [ownTopic]);
    const signal = await db.query("select event, payload, private from realtime.messages");
    assert.deepEqual(signal.rows, [{ event: "connection-changed", payload: {}, private: true }]);
    await as("authenticated", second);
    assert.equal((await feed()).rows.length, 1);
    assert.equal((await db.query("select * from realtime.messages")).rows.length, 0);
    await as("authenticated", outsider);
    assert.equal((await feed()).rows.length, 0);
    assert.equal((await topic()).rows[0].topic, null);
    assert.equal((await db.query("select * from my_connection_detail($1)", [match])).rows.length, 0);
    assert.equal(await send("No access"), false);
    assert.equal(await count("direct_messages"), 0);
    await as("authenticated", second);
    const privateMessage = (await db.query<{ id: string }>("select id from read_private_feed($1)", [match])).rows[0].id;
    assert.equal((await db.query<{ closed: boolean }>(
      "select submit_safety_report('connection', $1, null, $2, 'harassment', 'Synthetic concern') as closed",
      [match, privateMessage])).rows[0].closed, true);
    assert.equal(await count("reports"), 1);
    await as("authenticated", first);
    assert.equal(await count("reports"), 0);
    assert.equal(await count("notifications"), 0);
    assert.equal((await feed()).rows.length, 0);
    assert.equal(await send("Closed"), false);
    assert.equal((await connections()).rows.length, 0);
    await db.exec("reset role");
    await db.query("delete from reports where match_id = $1", [match]);
    await db.query("delete from member_settings where user_id in ($1, $2)", [first, second]);
    await db.query("delete from user_interests where user_id in ($1, $2)", [first, second]);
    await db.query(`update user_preferences set connection_intents = '{friendship}', relationship_intents = '{}'
      where user_id in ($1, $2)`, [first, second]);
    await db.query(`update tables set status = 'completed', opens_at = now() - interval '121 hours',
      picks_open_at = now() - interval '25 hours', closes_at = now() - interval '1 hour' where id = $1`, [group]);
    await as("authenticated", first);
    assert.equal(await submit([2]), false);
  });

  await t.test("acceptance notifies the sender and offers one planner invitation to each participant", async () => {
    const pair = "00000000-0000-4000-8000-000000000011";
    await db.exec("reset role");
    await db.query("insert into user_preferences (user_id, connection_intents) values ($1, '{friendship}') on conflict (user_id) do nothing", [outsider]);
    await db.query(`insert into tables (id, market, cycle_start, status, opens_at, picks_open_at, closes_at)
      values ($1, 'Test City', current_date + 7, 'picking', now() - interval '100 hours', now() - interval '4 hours', now() + interval '20 hours')`, [pair]);
    await db.query(`insert into table_members (table_id, user_id, cycle_start, seat)
      values ($1, $2, current_date + 7, 1), ($1, $3, current_date + 7, 2)`, [pair, first, outsider]);
    const submit = async (seats: number[]) =>
      (await db.query<{ saved: boolean }>("select submit_private_picks($1, $2) as saved", [pair, seats])).rows[0].saved;
    const notices = () => db.query<{ kind: string; body: string }>("select kind, body from notifications order by kind");
    await db.exec(`insert into restaurants (name, kind, cuisine, description, city, area, address,
      cost_for_two_paise, opens_at, closes_at, is_demo, is_published)
      values ('Open fixture', 'cafe', 'Coffee', 'A test restaurant listing', 'Test City', 'Public area', 'Fixture address', 45000, '10:00', '20:00', false, true),
      ('Hidden fixture', 'cafe', 'Coffee', 'A test restaurant listing', 'Test City', 'Public area', 'Fixture address', 45000, '10:00', '20:00', false, false),
      ('Synthetic fixture', 'cafe', 'Coffee', 'A test restaurant listing', 'Test City', 'Public area', 'Fixture address', 45000, '10:00', '20:00', true, true)`);

    await as("authenticated", first);
    assert.equal(await submit([2, 2, 2, 2, 2, 2]), false);
    assert.equal(await submit([2]), true);
    assert.equal((await notices()).rows.length, 0);
    await as("authenticated", outsider);
    assert.deepEqual((await notices()).rows.map(({ kind }) => kind), ["connection_request"]);
    const incoming = (await db.query<{ id: string }>("select id from my_connection_requests()")).rows;
    assert.equal(incoming.length, 1);
    const accept = async () => (await db.query<{ result: string | null }>(
      "select answer_connection_request($1, true) as result", [incoming[0].id])).rows[0].result;
    const match = await accept();
    assert.ok(match);
    assert.equal(await accept(), match);
    assert.deepEqual((await notices()).rows.map(({ kind }) => kind), ["meeting_suggestions"]);
    assert.equal((await db.query("select id from my_connection_requests()")).rows.length, 0);
    assert.deepEqual((await db.query<{ id: string }>("select id from my_connection_cards()")).rows.map(({ id }) => id), [match]);
    await as("authenticated", first);
    assert.deepEqual((await notices()).rows.map(({ kind }) => kind), ["connection_accepted", "meeting_suggestions"]);
    assert.equal((await db.query("select * from meeting_inventory($1,'Nowhere')", [match])).rows.length, 0);
    assert.deepEqual((await db.query("select title,locality,price_paise from meeting_inventory($1,'Test City')", [match])).rows,
      [{ title: "Open fixture", locality: "Public area", price_paise: 45000 }]);
    assert.deepEqual((await db.query("select * from meeting_city($1,'Bengaluru')", [match])).rows, [{ mine: "Bengaluru", agreed: null }]);
    await as("authenticated", outsider);
    assert.deepEqual((await db.query("select * from meeting_city($1,'Chennai')", [match])).rows, [{ mine: "Chennai", agreed: null }]);
    assert.deepEqual((await db.query("select * from meeting_city($1,'Bengaluru')", [match])).rows, [{ mine: "Bengaluru", agreed: "Bengaluru" }]);
    await as("authenticated", first);
    await assert.rejects(db.query("select claim_meeting_rank($1,$2,'fixture')", [first, match]), { code: "42501" });
    await db.query("select my_ai_consent('meeting_gemini',true)");
    await as("service_role");
    const claimRanking = () => db.query<{ token: string | null }>("select claim_meeting_rank($1,$2,'fixture') as token", [first, match]);
    const token = (await claimRanking()).rows[0].token;
    assert.ok(token);
    assert.equal((await claimRanking()).rows[0].token, null);
    assert.equal((await db.query<{ saved: boolean }>("select finish_meeting_rank($1,$2,array[1]) as saved", [first, token])).rows[0].saved, true);
    await as("authenticated", first);
    assert.deepEqual((await db.query("select cached_meeting_rank($1,'fixture')", [match])).rows, [{ cached_meeting_rank: [1] }]);
    await db.query("select my_ai_consent('meeting_gemini',false)");
    assert.deepEqual((await db.query("select cached_meeting_rank($1,'fixture')", [match])).rows, [{ cached_meeting_rank: null }]);
    assert.deepEqual((await db.query<{ id: string }>("select id from my_connection_cards()")).rows.map(({ id }) => id), [match]);
    await db.exec("reset role");
    assert.equal(Number((await db.query<{ total: number }>("select count(*) as total from mutual_matches where table_id = $1", [pair])).rows[0].total), 1);
    await db.query("delete from tables where id = $1", [pair]);
    await db.query("delete from restaurants where city = 'Test City'");
    await db.query("delete from user_preferences where user_id = $1", [outsider]);
  });

  await t.test("bookings enforce capacity, preserve idempotency, and limit read access", async () => {
    const catalog = async () => (await db.query<{ available_slots: number }>(
      "select available_slots from experience_catalog($1)", [experience])).rows[0].available_slots;
    async function book(price = 24900, key = request) {
      const { rows } = await db.query<{ id: string }>("select checkout_experience($1, $2, $3) as id", [experience, key, price]);
      return rows[0].id;
    }
    await as("authenticated", first);
    assert.equal(await catalog(), 1);
    await assert.rejects(book(19900), { code: "22023" });
    await assert.rejects(db.query("select confirm_simulated_booking($1, $2)", [experience, request]), { code: "42501" });
    const booking = await book();
    assert.equal(await book(24900, poll), booking);
    assert.equal(await catalog(), 0);
    assert.equal(await count("bookings"), 1);
    assert.deepEqual((await db.query("select id, price_paise, status from my_experience_bookings()")).rows,
      [{ id: booking, price_paise: 24900, status: "simulated_confirmed" }]);
    await as("authenticated", second);
    assert.equal(await count("bookings"), 0);
    assert.equal((await db.query("select id from my_experience_bookings()")).rows.length, 0);
    await assert.rejects(book(), { code: "22023" });
    assert.equal((await db.query<{ cancelled: boolean }>("select cancel_experience_booking($1) as cancelled", [booking])).rows[0].cancelled, false);
    await assert.rejects(db.query("select admin_business_metrics()"), { code: "42501" });
    await as("authenticated", administrator);
    assert.equal(await count("bookings"), 1);
    const metrics = (await db.query<{ result: { registered: number; bookingPaise: number; bookings: number } }>(
      "select admin_business_metrics() as result")).rows[0].result;
    assert.equal(metrics.registered, 4);
    assert.equal(metrics.bookingPaise, 24900);
    assert.equal(metrics.bookings, 1);
    await as("service_role");
    await assert.rejects(db.query("update bookings set price_paise = 1"), { code: "23514" });
    await assert.rejects(db.query("update bookings set confirmed_at = null"), { code: "23514" });
    await as("authenticated", first);
    assert.equal((await db.query<{ cancelled: boolean }>("select cancel_experience_booking($1) as cancelled", [booking])).rows[0].cancelled, true);
    assert.equal(await catalog(), 1);
    await assert.rejects(book(), { code: "22023" });
  });

  await t.test("pass checkout checks cycle and price and queues only the owner", async () => {
    await as("authenticated", first);
    const { rows: [{ cycle }] } = await db.query<{ cycle: string }>("select cycle_start::text as cycle from next_table_cycle()");
    const buy = async (day: string, price: number) =>
      (await db.query<{ id: string | null }>("select purchase_extra_table_pass($1, $2) as id", [day, price])).rows[0].id;
    assert.equal(await buy("2001-01-01", 9900), null);
    assert.equal(await buy(cycle, 1), null);
    const pass = await buy(cycle, 9900);
    assert.ok(pass);
    assert.equal(await buy(cycle, 9900), pass);
    const optIn = async () => (await db.query<{ queued: boolean }>("select queue_extra_table($1) as queued", [pass])).rows[0].queued;
    await as("authenticated", second);
    assert.equal(await optIn(), false);
    assert.equal((await db.query("select * from my_extra_table_passes()")).rows.length, 0);
    await as("authenticated", first);
    assert.equal(await optIn(), true);
    assert.deepEqual((await db.query("select status, price_paise from my_extra_table_passes()")).rows, [{ status: "queued", price_paise: 9900 }]);
    await db.exec("reset role");
    await db.query("delete from table_queue where user_id = $1 and cycle_start = $2", [first, cycle]);
  });

  await t.test("reports are visible to reporters and administrators only", async () => {
    await as("authenticated", first);
    await assert.rejects(db.query("insert into reports (reporter_id, reported_user_id, reason) values ($1, $2, 'Test report')",
      [first, outsider]), { code: "42501" });
    assert.equal((await db.query<{ ok: boolean }>("select submit_safety_report('table', $1, 2, null, 'other', 'Test report') as ok", [group])).rows[0].ok, true);
    assert.equal(await count("reports"), 1);
    await assert.rejects(db.query("select resolution_note from reports"), { code: "42501" });
    await assert.rejects(db.query("select * from moderation_queue('open')"), { code: "42501" });
    await as("authenticated", second);
    assert.equal(await count("reports"), 0);
    await as("authenticated", administrator);
    assert.equal(await count("reports"), 1);
    const ticket = (await db.query<{ id: string; version: string }>("select id, updated_at::text as version from moderation_queue('open')")).rows[0];
    const resolve = "select resolve_safety_report($1, $2, 'resolved', $3) as ok";
    assert.equal((await db.query<{ ok: boolean }>(resolve, [ticket.id, ticket.version, ""])).rows[0].ok, false);
    assert.equal((await db.query<{ ok: boolean }>(resolve, [ticket.id, ticket.version, "Reviewed synthetic concern"])).rows[0].ok, true);
    assert.equal((await db.query<{ ok: boolean }>(resolve, [ticket.id, ticket.version, "Stale review"])).rows[0].ok, false);
    await as("authenticated", first);
    await assert.rejects(db.query(resolve, [ticket.id, ticket.version, "Unauthorized review"]), { code: "42501" });
    assert.deepEqual((await db.query("select status from reports")).rows, [{ status: "resolved" }]);
  });

  await t.test("export contains only the caller's account data and captures withdrawal", async () => {
    await as("anon");
    await assert.rejects(db.query("select my_account_export()"), { code: "42501" });
    await as("authenticated", second);
    await db.query("insert into member_settings (user_id, share_host_context) values ($1, true)", [second]);
    await db.query("update member_settings set share_host_context = false where user_id = $1", [second]);
    const { rows: [{ account }] } = await db.query<{ account: Record<string, unknown> }>("select my_account_export() as account");
    assert.equal("private_picks" in account, false);
    assert.equal("direct_messages" in account, false);
    assert.equal("reports" in account, false);
    assert.deepEqual(await db.query("select granted from consent_records where purpose = 'gemini_overlap_processing' order by created_at")
      .then(({ rows }) => rows), [{ granted: true }, { granted: false }]);
    await db.exec("reset role");
    await db.query("delete from member_settings where user_id = $1", [second]);
  });

  await t.test("a real workspace blocks demo seed, time change and reset even for an administrator", async () => {
    await as("authenticated", administrator);
    assert.deepEqual((await db.query("select * from evaluator_scenarios()")).rows, []);
    assert.equal((await db.query<{ allowed: boolean }>("select move_demo_table_to_picking($1) as allowed", [group])).rows[0].allowed, false);
    assert.equal((await db.query<{ id: string | null }>("select reset_evaluator_table($1) as id", [group])).rows[0].id, null);
    await as("service_role");
    assert.equal((await db.query<{ id: string | null }>("select seed_demo_table() as id")).rows[0].id, null);
  });

  await t.test("drafts are private and resumable, completion checks consent and age, and edits are atomic", async () => {
    await db.exec("reset role");
    await db.query("insert into auth.users (id, email_confirmed_at) values ($1, now())", [newMember]);
    await as("authenticated", newMember);
    const queue = "select join_weekly_queue() as cycle";
    await assert.rejects(db.query(queue), { code: "42501" });

    const profile = {
      name: "Synthetic Member", birthDate: "1998-10-12", gender: "Woman", pronouns: "she/her", bio: "Reading by the window.",
      city: "Bengaluru", hometown: "Mysuru", college: "Synthetic College", graduationYear: "2020", domain: "Design",
      languages: ["English", "Kannada"], interests: ["Books", "Music", "Filter coffee"], intention: "friendship_only",
      connection: "friends", preferredGenders: [], minimumAge: "18", maximumAge: "40", guidelines: true, privacy: true,
    };
    const draft = "select save_onboarding_draft($1, $2, $3) as revision";
    const complete = "select save_member_profile($1, $2, $3, $4) as version";
    assert.equal((await db.query<{ revision: number }>(draft, [JSON.stringify(profile), 3, 0])).rows[0].revision, 1);
    assert.equal((await db.query<{ revision: number | null }>(draft, [JSON.stringify(profile), 2, 0])).rows[0].revision, null);
    await as("authenticated", outsider);
    assert.equal(await count("onboarding_drafts"), 0);
    await assert.rejects(db.query("insert into storage.objects (bucket_id, name) values ('profile-photos', $1)", [`${newMember}/profile`]), { code: "42501" });
    await as("authenticated", newMember);
    const saved = await db.query<{ step: number }>("select step from onboarding_drafts");
    assert.equal(saved.rows[0].step, 3);
    await db.query("insert into storage.objects (bucket_id, name) values ('profile-photos', $1)", [`${newMember}/profile`]);
    await assert.rejects(db.query(complete, [JSON.stringify({ ...profile, birthDate: "2020-01-01" }), true, 1, null]), { code: "22023" });
    await assert.rejects(db.query(complete, [JSON.stringify({ ...profile, privacy: false }), true, 1, null]), { code: "22023" });
    const completed = await db.query<{ version: Date }>(complete, [JSON.stringify(profile), true, 1, null]);
    assert.ok(completed.rows[0].version);
    assert.equal(await count("onboarding_drafts"), 0);
    assert.equal(await count("consent_records"), 2);
    assert.equal(await count("user_interests"), 3);
    assert.deepEqual((await db.query(queue)).rows, (await db.query(queue)).rows);
    const version = await db.query<{ version: string }>("select updated_at::text as version from profiles");
    await db.query(complete, [JSON.stringify({ ...profile, city: "Pune", bio: "Updated bio", interests: ["Books", "Cinema", "Art"] }), false, 0, version.rows[0].version]);
    assert.equal((await db.query<{ biography: string }>("select biography from profiles")).rows[0].biography, "Updated bio");
    assert.equal(await count("consent_records"), 2);
    assert.equal(await count("table_queue"), 1);
    assert.equal((await db.query<{ market: string }>("select market from table_queue")).rows[0].market, "pune");
  });

  await t.test("Table peers only receive opted-in roster details", async () => {
    await db.exec("reset role");
    await db.query("update profiles set pronouns = 'they/them' where user_id = $1", [second]);
    await db.query("delete from blocked_users where blocker_id = $1 and blocked_id = $2", [first, second]);
    await as("authenticated", first);
    assert.deepEqual((await db.query("select * from my_table_people($1)", [group])).rows, []);
    await db.exec("reset role");
    await db.query("delete from reports where reporter_id = $1 and reported_user_id = $2", [first, second]);
    await as("authenticated", second);
    await db.query("insert into member_settings (user_id, share_pronouns, share_hometown) values ($1, false, true)", [second]);
    await as("authenticated", first);
    const readPeople = "select pronouns, hometown from my_table_people($1)";
    assert.deepEqual((await db.query(readPeople, [group])).rows, [{ pronouns: null, hometown: "Test Town" }]);
    await as("authenticated", outsider);
    assert.deepEqual((await db.query(readPeople, [group])).rows, []);
  });

  await t.test("Table allocations recheck eligibility and atomically create six unique seats", async () => {
    await db.exec("reset role");
    const ids = Array.from({ length: 11 }, (_, index) => `10000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`);
    const { rows: [{ cycle }] } = await db.query<{ cycle: string }>(
      "select (date_trunc('week', current_date)::date + 7)::text as cycle",
    );
    await db.query("insert into auth.users (id, email_confirmed_at) select id, now() from unnest($1::uuid[]) as u(id)", [ids]);
    await db.query(`update profiles set display_name = 'Fixture Seat', age = 25, gender = 'Woman',
      current_city = 'Test City', hometown = 'Test Town', graduation_year = 2022, college = 'Test College',
      professional_domain = 'Design', biography = 'Synthetic profile', photo_path = 'synthetic/photo',
      onboarding_completed_at = now() where user_id = any($1)`, [ids]);
    await db.query("insert into user_preferences (user_id, connection_intents) select id, '{friendship}' from unnest($1::uuid[]) as u(id)", [ids]);
    await db.query("insert into table_queue (cycle_start, market, user_id) select $1, 'test city', id from unnest($2::uuid[]) as u(id)", [cycle, ids]);
    await db.query("update table_queue set market = 'TEST   city' where user_id = $1", [ids[1]]);
    await db.query("insert into user_interests (user_id, interest) select id, 'Books' from unnest($1::uuid[]) as u(id)", [ids]);
    const initial = await db.query<{ user_id: string; fingerprint: string }>(
      "select user_id::text, fingerprint from mutuals_private.queue_candidates($1, null)", [cycle],
    );
    const fingerprints = new Map(initial.rows.map((row) => [row.user_id, row.fingerprint]));
    const selection = ids.slice(0, 6);
    async function commit(members = selection) {
      const { rows } = await db.query<{ id: string | null }>(
        "select mutuals_private.commit_table($1, 'test city', $2, $3, 'Test Table') as id",
        [cycle, members, members.map((id) => fingerprints.get(id))],
      );
      return rows[0].id;
    }
    assert.equal(await commit(selection.slice(0, 5)), null);
    await db.query("update table_queue set market = 'elsewhere' where user_id = $1", [selection[0]]);
    assert.equal(await commit(), null);
    await db.query("update table_queue set market = 'test city' where user_id = $1", [selection[0]]);
    await db.query("insert into blocked_users (blocker_id, blocked_id) values ($1, $2)", selection.slice(0, 2));
    assert.equal(await commit(), null);
    await db.query("delete from blocked_users where blocker_id = $1 and blocked_id = $2", selection.slice(0, 2));
    await db.query("insert into reports (reporter_id, reported_user_id, reason) values ($1, $2, 'Fixture separation')", selection.slice(0, 2));
    assert.equal(await commit(), null);
    await db.query("delete from reports where reporter_id = $1 and reported_user_id = $2", selection.slice(0, 2));
    await db.query("update auth.users set banned_until = now() + interval '1 day' where id = $1", [selection[0]]);
    assert.equal(await commit(), null);
    await db.query("update auth.users set banned_until = null where id = $1", [selection[0]]);
    const created = await commit();
    assert.ok(created);
    assert.equal(await commit([...selection].reverse()), created);
    assert.equal(await commit([ids[0], ...ids.slice(6)]), null);
    const seats = await db.query<{ count: number }>("select count(*)::integer as count from table_members where table_id = $1", [created]);
    assert.equal(seats.rows[0].count, 6);

    const candidates = await db.query<{ user_id: string; pass_id: string | null }>(
      "select user_id::text, pass_id::text from mutuals_private.queue_candidates($1, $2)", [cycle, [ids[0]]],
    );
    assert.equal(candidates.rows.length, 0);
    await db.query("insert into extra_table_passes (user_id, cycle_start) values ($1, $2)", [ids[0], cycle]);
    assert.equal((await db.query("select * from mutuals_private.queue_candidates($1, $2)", [cycle, [ids[0]]])).rows.length, 0);
    await db.query("update table_queue set extra_requested = true where user_id = $1 and cycle_start = $2", [ids[0], cycle]);
    const passCandidate = await db.query<{ pass_id: string; fingerprint: string }>(
      "select pass_id::text, fingerprint from mutuals_private.queue_candidates($1, $2)", [cycle, [ids[0]]],
    );
    assert.ok(passCandidate.rows[0].pass_id);
    fingerprints.set(ids[0], passCandidate.rows[0].fingerprint);
    assert.ok(await commit([ids[0], ...ids.slice(6)]));
    assert.equal((await db.query("select * from mutuals_private.queue_candidates($1, $2)", [cycle, [ids[0]]])).rows.length, 0);

    await db.query(`update tables set opens_at = now() - interval '1 hour',
      picks_open_at = now() + interval '95 hours', closes_at = now() + interval '119 hours' where id = $1`, [created]);
    await as("authenticated", ids[0]);
    assert.equal((await db.query<{ phase: string }>("select phase from my_table_history() where id = $1", [created])).rows[0].phase, "active");
    await assert.rejects(db.query("select shared_overlaps, allocation_key from tables where id = $1", [created]), { code: "42501" });
    assert.equal((await db.query<{ allowed: boolean }>("select move_demo_table_to_picking($1) as allowed", [created])).rows[0].allowed, false);
    await assert.rejects(db.query("select table_allocation_candidates($1)", [cycle]), { code: "42501" });
    await db.query("insert into member_settings (user_id, share_table_overlaps) values ($1, true)", [ids[0]]);
    assert.equal((await db.query("select * from my_table_overlaps($1)", [created])).rows.length, 0);
    await as("authenticated", ids[1]);
    await db.query("insert into member_settings (user_id, share_table_overlaps) values ($1, true)", [ids[1]]);
    await as("authenticated", ids[0]);
    assert.deepEqual((await db.query("select label, member_count from my_table_overlaps($1)", [created])).rows,
      [{ label: "Books", member_count: 2 }]);
    assert.equal((await db.query("select * from my_table_seats($1)", [created])).rows.length, 6);
    assert.equal((await db.query<{ sent: boolean }>("select report_table_member($1, 2, 'Test report') as sent", [created])).rows[0].sent, true);
    assert.equal((await db.query("select * from my_table_seats($1)", [created])).rows.length, 5);
    assert.equal((await db.query<{ left: boolean }>("select leave_table($1) as left", [created])).rows[0].left, true);
    assert.equal((await db.query("select * from my_table_seats($1)", [created])).rows.length, 0);
    assert.equal((await db.query("select id from my_table_history() where id = $1 and left_at is not null", [created])).rows.length, 1);
  });

  await t.test("groups authorize chat, host writes, votes, pagination, and private live signals", async () => {
    await db.exec("reset role");
    await db.query(`update tables set status = 'picking', opens_at = now() - interval '100 hours',
      picks_open_at = now() - interval '4 hours', closes_at = now() + interval '20 hours' where id = $1`, [group]);
    await db.query("insert into user_interests (user_id, interest) values ($1, 'Books'), ($2, 'Books')", [first, second]);
    const topic = "select my_live_table_topic($1) as topic";
    const reportFeed = "select * from read_table_feed($1)";
    await as("authenticated", outsider);
    assert.equal((await db.query<{ topic: string | null }>(topic, [group])).rows[0].topic, null);
    assert.equal((await db.query(reportFeed, [group])).rows.length, 0);
    await assert.rejects(db.query("select claim_table_host($1)", [group]), { code: "42501" });
    await as("service_role");
    assert.equal((await db.query("select * from table_host_inputs($1)", [group])).rows.length, 0);
    await as("authenticated", first);
    await db.query("insert into member_settings (user_id, share_table_overlaps, share_host_context) values ($1, true, true)", [first]);
    await as("authenticated", second);
    await db.query("update member_settings set share_table_overlaps = true, share_host_context = true where user_id = $1", [second]);
    await as("service_role");
    assert.deepEqual((await db.query("select label, member_count from table_host_inputs($1)", [group])).rows,
      [{ label: "Books", member_count: 2 }]);
    const lease = "select claim_table_host($1) as lease";
    const claim = (await db.query<{ lease: string }>(lease, [group])).rows[0].lease;
    assert.ok(claim);
    assert.equal((await db.query<{ lease: string | null }>(lease, [group])).rows[0].lease, null);
    await db.query("select finish_table_host($1, $2, 'fallback', '{}'::jsonb, 'First Chapters', 'Welcome', $3)",
      [group, claim, Array.from({ length: 5 }, () => "Synthetic example prompt")]);
    assert.equal((await db.query<{ lease: string | null }>(lease, [group])).rows[0].lease, null);
    await as("authenticated", outsider);
    assert.equal((await db.query("select * from read_table_host($1)", [group])).rows.length, 0);
    await as("authenticated", first);
    assert.ok((await db.query("select * from read_table_host($1)", [group])).rows.length);
    const send = "insert into table_messages (table_id, sender_id, body) values ($1, $2, $3)";
    await assert.rejects(db.query(send, [group, second, "Forged sender"]), { code: "42501" });
    await assert.rejects(db.query(send, [group, first, " "]), { code: "23514" });
    await assert.rejects(db.query("insert into table_messages (table_id, body, kind, event_key) values ($1, 'Fake host', 'host', 'fake')",
      [group]), { code: "42501" });
    await db.query(send, [group, first, "Hello from a member"]);
    await db.query("select ensure_table_day_messages($1)", [group]);
    await db.query("select ensure_table_day_messages($1)", [group]);
    const initial = await db.query<{ id: string; created_at: string; kind: string }>(
      "select id, created_at::text, kind from read_table_feed($1)", [group],
    );
    assert.equal(initial.rows.filter((row) => row.kind === "host").length, 2);
    assert.equal(initial.rows.filter((row) => row.kind === "system").length, 1);
    const newest = initial.rows[0];
    assert.equal((await db.query("select * from read_table_feed($1, $2, $3, 2)", [group, newest.created_at, newest.id])).rows.length, 2);

    const vote = "select vote_table_poll($1, $2, 1::smallint) as voted";
    await as("authenticated", second);
    assert.equal((await db.query<{ voted: boolean }>(vote, [group, poll])).rows[0].voted, true);
    assert.equal((await db.query<{ voted: boolean }>(vote, [group, poll])).rows[0].voted, false);
    const aggregate = await db.query("select totals, my_vote, completed_days from my_table_activity($1)", [group]);
    assert.deepEqual(aggregate.rows, [{ totals: [1, 1], my_vote: 1, completed_days: [5] }]);
    const channels = await db.query<{ topic: string }>(topic, [group]);
    await db.query("select set_config('request.realtime.topic', $1, false)", [channels.rows[0].topic]);
    const signals = await db.query("select distinct payload, private from realtime.messages");
    assert.deepEqual(signals.rows, [{ payload: {}, private: true }]);
    const invite = async () => (await db.query<{ shared: boolean }>(
      "select invite_table_to_experience($1, $2) as shared", [group, experience])).rows[0].shared;
    assert.equal(await invite(), true);
    assert.equal(await invite(), true);
    await as("authenticated", first);
    assert.deepEqual((await db.query("select title from my_table_experience_invites($1)", [group])).rows, [{ title: "Test mixer" }]);
    await as("authenticated", outsider);
    assert.equal(await invite(), false);
    assert.equal((await db.query("select * from my_table_experience_invites($1)", [group])).rows.length, 0);
    assert.equal((await db.query("select * from realtime.messages")).rows.length, 0);
    assert.equal((await db.query(reportFeed, [group])).rows.length, 0);
    await db.exec("reset role");
    await db.query("delete from tables where id = $1", [group]);
    assert.equal((await db.query("select id from table_messages where table_id = $1", [group])).rows.length, 0);
  });
  await t.test("only verified hosts publish events and hosts see tickets sold", async () => {
    const club = "00000000-0000-4000-8000-000000000060";
    const freeClub = "00000000-0000-4000-8000-000000000061";
    const eventKey = "00000000-0000-4000-8000-000000000062";
    const spoofKey = "00000000-0000-4000-8000-000000000063";
    const orgUser = "insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), '{\"account_type\":\"organisation\"}')";
    await db.exec("reset role");
    await assert.rejects(db.query(orgUser, [freeClub, "club@gmail.com"]), { code: "22023" });
    await db.query(orgUser, [club, "team@runclub.example"]);
    assert.deepEqual((await db.query("select account_type from profiles where user_id = $1", [club])).rows,
      [{ account_type: "organisation" }]);

    const createEvent = `insert into experiences (title, description, city, venue, address, starts_at, capacity, price_paise,
      category, host_id, request_key, is_published) values ('Sunrise 5K', 'An easy social run', 'Test City', 'Lake gate',
      '1 Lake Road, Test City', now() + interval '3 days', 10, 20000, 'running', $1, $2, true) returning id, host_name, is_demo`;
    const submit = "select submit_host_application($1, 'Test City', null, $2, $3::text[], '{}'::text[], null, null, null) as id";
    await as("authenticated", club);
    await assert.rejects(db.query(createEvent, [club, eventKey]), { code: "42501" });
    assert.equal((await db.query("select * from experience_catalog()")).rows.length, 0);
    assert.equal((await db.query<{ id: string | null }>(submit, ["Run Club", "https://instagram.com/runclub", []])).rows[0].id, null);
    assert.equal((await db.query<{ id: string | null }>(submit, ["Run Club", "javascript:alert(1)", ["https://lu.ma/past"]])).rows[0].id, null);
    assert.ok((await db.query<{ id: string | null }>(submit, ["Run Club", "https://instagram.com/runclub", ["https://lu.ma/past"]])).rows[0].id);
    await assert.rejects(db.query("update host_applications set status = 'approved'"), { code: "42501" });
    await assert.rejects(db.query(createEvent, [club, eventKey]), { code: "42501" });

    await as("authenticated", first);
    assert.equal(await count("host_applications"), 0);
    await assert.rejects(db.query("select * from admin_host_applications('pending')"), { code: "42501" });
    await as("authenticated", administrator);
    const queue = await db.query<{ id: string; updated_at: string; email: string }>(
      "select id, updated_at::text, email from admin_host_applications('pending')");
    assert.equal(queue.rows.length, 1);
    assert.equal(queue.rows[0].email, "team@runclub.example");
    const review = "select review_host_application($1, $2::timestamptz, $3, $4) as ok";
    assert.equal((await db.query<{ ok: boolean }>(review, [queue.rows[0].id, queue.rows[0].updated_at, false, " "])).rows[0].ok, false);
    assert.equal((await db.query<{ ok: boolean }>(review, [queue.rows[0].id, queue.rows[0].updated_at, true, null])).rows[0].ok, true);
    assert.equal((await db.query<{ ok: boolean }>(review, [queue.rows[0].id, queue.rows[0].updated_at, true, null])).rows[0].ok, false);

    await as("authenticated", club);
    assert.equal((await db.query("select * from notifications where kind = 'host_review'")).rows.length, 1);
    const created = await db.query<{ id: string; host_name: string; is_demo: boolean }>(createEvent, [club, eventKey]);
    assert.equal(created.rows[0].host_name, "Run Club");
    assert.equal(created.rows[0].is_demo, false);
    await assert.rejects(db.query(createEvent, [club, eventKey]), { code: "23505" });
    await assert.rejects(db.query(createEvent, [first, spoofKey]), { code: "42501" });
    const hosted = created.rows[0].id;

    await as("authenticated", first);
    assert.deepEqual((await db.query("select host_name, host_kind, address from experience_catalog($1)", [hosted])).rows,
      [{ host_name: "Run Club", host_kind: "organisation", address: "1 Lake Road, Test City" }]);
    assert.ok((await db.query<{ id: string }>("select checkout_experience($1, $2, 20000) as id", [hosted, spoofKey])).rows[0].id);
    await as("authenticated", second);
    assert.equal((await db.query("select * from hosted_event_attendees($1)", [hosted])).rows.length, 0);
    assert.equal((await db.query("select * from my_hosted_events()")).rows.length, 0);
    await as("authenticated", club);
    assert.deepEqual((await db.query("select tickets_sold, gross_paise from my_hosted_events()")).rows,
      [{ tickets_sold: 1, gross_paise: 20000 }]);
    assert.deepEqual((await db.query("select first_name, status from hosted_event_attendees($1)", [hosted])).rows,
      [{ first_name: "Updated", status: "simulated_confirmed" }]);
  });

  await t.test("restaurant reservations hold slot capacity, settle bills once, and feed dining revenue", async () => {
    const place = "00000000-0000-4000-8000-000000000060";
    await as("service_role");
    await db.query(`insert into restaurants (id, name, kind, cuisine, description, city, area, address, cost_for_two_paise,
      opens_at, closes_at, max_party_size, reservations_per_slot)
      values ($1, 'Test Kitchen', 'restaurant', 'Test cuisine', 'A synthetic test restaurant.', 'Test City', 'Test Area',
        '1 Test Road, Test City', 80000, '00:00', '23:30', 4, 1)`, [place]);
    const slot = async (time: string) => (await db.query<{ at: string }>(
      "select ((timezone('Asia/Kolkata', now())::date + 1 + $1::time) at time zone 'Asia/Kolkata')::text as at", [time])).rows[0].at;
    const [noon, quarter, half] = [await slot("12:00"), await slot("12:15"), await slot("12:30")];
    const reserve = async (at: string, party: number, key: string) => (await db.query<{ id: string | null }>(
      "select reserve_restaurant($1, $2::timestamptz, $3, 'Window seat', $4) as id", [place, at, party, key])).rows[0].id;
    const pay = async (id: string, bill: number, payable: number) => (await db.query<{ ok: boolean }>(
      "select pay_restaurant_bill($1, $2, $3) as ok", [id, bill, payable])).rows[0].ok;
    const cancel = async (id: string) => (await db.query<{ ok: boolean }>(
      "select cancel_restaurant_reservation($1) as ok", [id])).rows[0].ok;

    await as("anon");
    await assert.rejects(db.query("select * from restaurant_catalog()"), { code: "42501" });
    await as("authenticated", first);
    await assert.rejects(db.query("select * from restaurants"), { code: "42501" });
    await assert.rejects(db.query("select * from restaurant_reservations"), { code: "42501" });
    assert.deepEqual((await db.query("select name, opens_at, closes_at from restaurant_catalog()")).rows,
      [{ name: "Test Kitchen", opens_at: "00:00", closes_at: "23:30" }]);
    const tomorrow = "(timezone('Asia/Kolkata', now())::date + 1)";
    assert.deepEqual((await db.query(`select slot, remaining from restaurant_slots($1, ${tomorrow}) where slot = '12:00'`, [place])).rows,
      [{ slot: "12:00", remaining: 1 }]);
    assert.equal(await reserve(noon, 5, request), null);
    assert.equal(await reserve(quarter, 2, request), null);
    const booked = await reserve(noon, 4, request);
    assert.ok(booked);
    assert.equal(await reserve(noon, 4, request), booked);
    assert.equal((await db.query("select * from notifications where kind = 'reservation_confirmed'")).rows.length, 1);
    assert.deepEqual((await db.query(`select remaining from restaurant_slots($1, ${tomorrow}) where slot = '12:00'`, [place])).rows,
      [{ remaining: 0 }]);

    await as("authenticated", second);
    assert.equal(await reserve(noon, 2, poll), null);
    assert.equal((await db.query("select id from my_restaurant_reservations()")).rows.length, 0);
    assert.equal(await pay(booked, 184000, 165600), false);
    assert.equal(await cancel(booked), false);

    await as("authenticated", first);
    assert.equal(await pay(booked, 184000, 184000), false);
    assert.equal(await pay(booked, 50, 45), false);
    assert.equal(await pay(booked, 184000, 165600), true);
    assert.equal(await pay(booked, 184000, 165600), true);
    assert.equal(await pay(booked, 200000, 180000), false);
    assert.deepEqual((await db.query("select status, bill_paise, discount_paise, paid_paise, can_pay, can_cancel from my_restaurant_reservations()")).rows,
      [{ status: "paid", bill_paise: 184000, discount_paise: 18400, paid_paise: 165600, can_pay: false, can_cancel: false }]);
    assert.equal(await cancel(booked), false);

    await as("authenticated", second);
    const later = await reserve(half, 2, poll);
    assert.ok(later);
    assert.equal(await cancel(later), true);
    assert.equal(await cancel(later), true);
    assert.equal(await pay(later, 10000, 9000), false);

    await as("authenticated", administrator);
    const metrics = (await db.query<{ result: Record<string, number> }>("select admin_business_metrics() as result")).rows[0].result;
    assert.deepEqual([metrics.restaurants, metrics.reservations, metrics.paidReservations, metrics.diningBillPaise,
      metrics.diningDiscountPaise, metrics.diningPaidPaise, metrics.diningCommissionPaise], [1, 1, 1, 184000, 18400, 165600, 11040]);
    await as("service_role");
    await assert.rejects(db.query("update restaurant_reservations set paid_paise = 1 where id = $1", [booked]), { code: "23514" });
  });
});
