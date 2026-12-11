import { defineConfig, devices } from "@playwright/test";

const mode = process.env.E2E_MODE ?? "public";
if (!["public", "auth", "demo"].includes(mode)) throw new Error("E2E_MODE must be public, auth, or demo.");
const base = new URL(process.env.E2E_BASE_URL ?? "http://localhost:3050");
if (base.origin !== base.href.slice(0, -1) || base.protocol !== "http:" || base.hostname !== "localhost" || !base.port) {
  throw new Error("E2E_BASE_URL must be a loopback HTTP origin with an explicit port, such as http://localhost:3050.");
}

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: mode === "public" ? "public.spec.ts" : [`${mode}.spec.ts`, "public.spec.ts"],
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: base.origin,
    channel: process.env.E2E_CHROME_CHANNEL === "chrome" ? "chrome" : undefined,
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  webServer: {
    command: `npm run start -- --hostname localhost --port ${base.port}`,
    env: { NEXT_PUBLIC_APP_URL: base.origin, ...(mode === "demo" && { GEMINI_API_KEY: " ", GEMINI_MODEL: " " }) },
    url: base.origin,
    reuseExistingServer: false,
    timeout: 90_000,
  },
});
