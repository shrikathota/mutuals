import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.MUTUALS_DEMO_PASSWORD;
const adminPassword = process.env.MUTUALS_DEMO_ADMIN_PASSWORD;
const valid = (value) => value && value.length >= 12 && Buffer.byteLength(value) <= 72;
const rotate = process.argv.includes("--rotate-passwords");

if (process.env.MUTUALS_DEMO_MODE !== "true" || !url || !key
  || !valid(password) || !valid(adminPassword) || password === adminPassword) {
  throw new Error("Use dedicated demo settings and distinct member and administrator passwords, each 12 characters to 72 bytes.");
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const ready = await supabase.rpc("demo_workspace_ready");
if (ready.error || ready.data !== true) throw new Error("The database is not an enabled, isolated demo workspace.");

const users = await supabase.auth.admin.listUsers({ page: 1, perPage: 20 });
if (users.error) throw new Error("Could not read the demo accounts.");
const existing = new Map(users.data.users.map((user) => [user.email, user.id]));
// Demo hosts own the fictional event catalog: one organisation (club) and one individual host.
const accounts = [
  ...Array.from({ length: 14 }, (_, i) => [`seat${i + 1}@mutuals-demo.example`, password, "individual"]),
  ["admin@mutuals-demo.example", adminPassword, "individual"],
  ["host-club@mutuals-demo.example", password, "organisation"],
  ["host-individual@mutuals-demo.example", password, "individual"],
];
for (const [email, secret, accountType] of accounts) {
  const existingId = existing.get(email);
  if (existingId && !rotate) continue;
  const result = existingId
    ? await supabase.auth.admin.updateUserById(existingId, { password: secret, email_confirm: true })
    : await supabase.auth.admin.createUser({ email, password: secret, email_confirm: true, user_metadata: { account_type: accountType } });
  if (result.error) throw new Error(`Could not provision reserved synthetic account ${email}.`);
}

const seeded = await supabase.rpc("seed_demo_table");
if (seeded.error || !seeded.data) throw new Error("Could not seed the synthetic Table.");
console.log("Synthetic Chennai and Bengaluru Tables, queued members, demo hosts, hosted experiences, and bookings are ready. Open /demo and use the private credentials sheet.");
