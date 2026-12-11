import assert from "node:assert/strict";

const origin = new URL(process.argv[2] ?? "");
assert.equal(origin.protocol, "https:", "Use the actual HTTPS Production origin reported by Vercel.");
assert.equal(origin.href, origin.origin + "/", "Pass a deployment origin without path, query, or credentials.");

function get(path) {
  return fetch(new URL(path, origin), { redirect: "manual", signal: AbortSignal.timeout(20_000) });
}

const landing = await get("/");
assert.equal(landing.status, 200, "Landing page should be publicly accessible.");
assert.match(await landing.text(), /Strangers with something in common\./);
for (const path of ["/demo", "/guidelines", "/privacy", "/terms", "/login"]) {
  const response = await get(path);
  assert.equal(response.status, 200, path);
  if (path === "/demo") assert.match(await response.text(), /Synthetic evaluator workspace/);
}
for (const path of ["/dashboard", "/admin", "/admin/moderation"]) {
  const response = await get(path);
  assert.equal(response.status, 307, path);
  assert.equal(new URL(response.headers.get("location"), origin).pathname, "/login", path);
}
assert.equal((await get("/api/account/export")).status, 401);
console.log(`PASS: evaluator landing and signed-out route guards on ${origin.origin}.`);
