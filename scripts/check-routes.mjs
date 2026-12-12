import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout } from "node:timers/promises";

const socket = createServer().listen(0, "127.0.0.1");
await once(socket, "listening");
const { port } = socket.address();
await new Promise((resolve) => socket.close(resolve));

const base = `http://127.0.0.1:${port}`;
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
  stdio: "inherit",
});
let startError;
app.on("error", (error) => { startError = error; });

async function get(path) {
  return fetch(base + path, { redirect: "manual" });
}

try {
  let ready = false;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline && app.exitCode === null && !startError) {
    const response = await get("/").catch(() => null);
    if (response?.ok) {
      assert.match(await response.text(), /Strangers with something in common/);
      ready = true;
      break;
    }
    await setTimeout(250);
  }
  const liveAccess = await get("/api/tables/10000000-0000-4000-8000-000000000001/realtime");
  assert([401, 503].includes(liveAccess.status), "signed-out requests must never receive a Realtime token");
  const privateAccess = await get("/api/connections/10000000-0000-4000-8000-000000000001/realtime");
  assert([401, 503].includes(privateAccess.status), "signed-out requests must never receive a private Realtime token");
  assert.equal((await get("/api/account/export")).status, 401);
  assert([401, 503].includes((await get("/api/jobs/tables")).status), "unauthenticated job requests must be denied");
  if (startError) throw startError;
  assert(ready, "The production server did not respond on loopback. Check the server output and run npm run build first.");

  for (const [path, destination] of [
    ["/dashboard", "/login"],
    ["/dashboard/profile/edit", "/login"],
    ["/dashboard/settings", "/login"],
    ["/dashboard/table", "/login"],
    ["/dashboard/table/passes", "/login"],
    ["/dashboard/experiences", "/login"],
    ["/host", "/login"],
    ["/host/apply", "/login"],
    ["/host/events/new", "/login"],
    ["/admin/hosts", "/login"],
    ["/dashboard/experiences/bookings", "/login"],
    ["/dashboard/experiences/10000000-0000-4000-8000-000000000001", "/login"],
    ["/dashboard/experiences/10000000-0000-4000-8000-000000000001/checkout", "/login"],
    ["/dashboard/table/10000000-0000-4000-8000-000000000001", "/login"],
    ["/dashboard/table/10000000-0000-4000-8000-000000000001/chat", "/login"],
    ["/dashboard/table/10000000-0000-4000-8000-000000000001/picks", "/login"],
    ["/dashboard/connections", "/login"],
    ["/dashboard/connections/10000000-0000-4000-8000-000000000001", "/login"],
    ["/dashboard/connections/10000000-0000-4000-8000-000000000001/chat", "/login"],
    ["/onboarding", "/login"],
    ["/admin", "/login"],
    ["/admin/moderation", "/login"],
    ["/reset-password", "/forgot-password"],
    ["/auth/confirm?token_hash=invalid&type=recovery", "/auth/invalid-link"],
  ]) {
    const response = await get(path);
    assert.equal(response.status, 307, path);
    assert.equal(new URL(response.headers.get("location"), base).pathname, destination);
  }
  for (const path of ["/login", "/register", "/forgot-password", "/auth/invalid-link", "/privacy", "/terms", "/guidelines", "/contact"]) {
    assert.equal((await get(path)).status, 200, path);
  }
  const demo = await get("/demo");
  if (process.env.MUTUALS_DEMO_MODE === "true") assert.match(await demo.text(), /Synthetic evaluator workspace/);
  else assert.doesNotMatch(await demo.text(), /Synthetic evaluator workspace/);
  console.log("PASS: production HTTP route protection, email-link handling, and public entry points.");
} finally {
  app.kill();
}
