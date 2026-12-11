import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.MUTUALS_DEMO_PASSWORD;

if (process.env.MUTUALS_DEMO_MODE !== "true" || !url || !key
  || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
  throw new Error("Use dedicated demo settings and a demo password of at least 12 characters and at most 72 bytes.");
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const ready = await supabase.rpc("demo_workspace_ready");
if (ready.error || ready.data !== true) throw new Error("The database is not an enabled, isolated demo workspace.");

const users = await supabase.auth.admin.listUsers({ page: 1, perPage: 20 });
if (users.error) throw new Error("Could not read the demo accounts.");
const existing = new Set(users.data.users.map((user) => user.email));
for (let seat = 1; seat <= 6; seat++) {
  const email = `seat${seat}@mutuals-demo.example`;
  if (existing.has(email)) continue;
  const created = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw new Error(`Could not provision synthetic seat ${seat}.`);
}

const seeded = await supabase.rpc("seed_demo_table");
if (seeded.error || !seeded.data) throw new Error("Could not seed the synthetic Table.");
const experiences = await supabase.rpc("seed_demo_experiences");
if (experiences.error) throw new Error("Could not seed the synthetic experiences.");
console.log("Synthetic Table and experiences ready. Sign in as seat1@mutuals-demo.example with the configured demo password.");
