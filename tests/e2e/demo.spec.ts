import { expect, test, type Page } from "@playwright/test";
import { projectClient, screenshot, signIn } from "./helpers";

const connections = "/dashboard/connections";
const demoSuffix = "@mutuals-demo.example";

test("evaluator workflow: host, chat, daily poll, private choices, safety, commerce and admin", async ({ browser }) => {
  test.setTimeout(180_000);
  const memberPassword = process.env.MUTUALS_DEMO_PASSWORD;
  const adminPassword = process.env.MUTUALS_DEMO_ADMIN_PASSWORD;
  if (!memberPassword || !adminPassword) throw new Error("Set both isolated demo passwords before running this test.");
  if (process.env.GEMINI_API_KEY?.trim()) throw new Error("Clear the Gemini key for the deterministic fallback test.");
  const service = projectClient(process.env.SUPABASE_SERVICE_ROLE_KEY);
  expect(await service.rpc("demo_workspace_ready")).toMatchObject({ data: true, error: null });
  const operator = projectClient(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const operatorEmail = `admin${demoSuffix}`;
  expect((await operator.auth.signInWithPassword({ email: operatorEmail, password: adminPassword })).error).toBeNull();
  const { data: scenarios, error } = await operator.rpc("evaluator_scenarios");
  expect(error).toBeNull();
  expect(scenarios).toHaveLength(2);
  const tables: Record<string, string> = {};
  for (const scenario of scenarios) {
    const result = await operator.rpc("reset_evaluator_table", { target_table: scenario.id });
    expect(result.error).toBeNull();
    expect(result.data).toBeTruthy();
    tables[scenario.market] = result.data;
  }
  expect(await operator.rpc("ai_lab_day", { target_table: tables.chennai, demo_day: 4 })).toMatchObject({ data: true, error: null });

  const contexts = await Promise.all(Array.from({ length: 5 }, () => browser.newContext({ viewport: { width: 390, height: 844 } })));
  const [admin, ari, dev, anu, bala] = await Promise.all(contexts.map((context) => context.newPage()));
  try {
    await Promise.all([
      signIn(admin, operatorEmail, adminPassword, "/demo"), signIn(ari, `seat1${demoSuffix}`, memberPassword),
      signIn(dev, `seat2${demoSuffix}`, memberPassword), signIn(anu, `seat7${demoSuffix}`, memberPassword),
      signIn(bala, `seat8${demoSuffix}`, memberPassword),
    ]);
    const chennai = `/dashboard/table/${tables.chennai}`;
    const bengaluru = `/dashboard/table/${tables.bengaluru}`;
    const adminScenario = admin.getByRole("listitem").filter({ has: admin.getByRole("heading", { name: /^bengaluru ·/i }) });
    await anu.goto(chennai);
    await expect(anu.getByRole("heading", { name: "AI Table Host" })).toBeVisible();
    await expect(anu.getByRole("heading", { name: "Around the Table" })).toBeVisible();
    await anu.setViewportSize({ width: 1280, height: 900 });
    await screenshot(anu, "table.png");
    await anu.setViewportSize({ width: 390, height: 844 });

    const member = projectClient(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    expect((await member.auth.signInWithPassword({ email: `seat7${demoSuffix}`, password: memberPassword })).error).toBeNull();
    expect(await member.rpc("read_table_host", { target_table: tables.chennai })).toMatchObject({
      data: [{ source: "fallback" }], error: null,
    });
    await ari.goto(chennai);
    await expect(ari.getByText("This page could not be found.")).toBeVisible();
    const chat = `${chennai}/chat`;
    for (const page of [anu, bala]) {
      await page.goto(chat);
      await expect(page.getByText("Live updates connected", { exact: true })).toBeVisible();
    }
    const groupMessage = "Synthetic release check from the Chennai Table.";
    await anu.getByLabel("Message your Table").fill(groupMessage);
    await anu.getByRole("button", { name: "Send", exact: true }).click();
    await expect(bala.getByText(groupMessage, { exact: true })).toBeVisible();
    await anu.getByRole("button", { name: "Mark as participated" }).click();
    await expect(anu.getByText("Participated", { exact: true }).first()).toBeVisible();
    await bala.getByRole("radio", { name: /Filter coffee/ }).check();
    await bala.getByRole("button", { name: "Cast vote" }).click();
    await expect(bala.getByText("Your vote is counted.")).toBeVisible();
    await expect(anu.locator("label").filter({ hasText: "Filter coffee" }).getByText("1 vote", { exact: true })).toBeVisible();

    for (const day of [2, 1, 3, 4, 5]) {
      const button = adminScenario.getByRole("button", { name: "Day " + day, exact: true });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await ari.goto(bengaluru + "/chat");
      await expect(ari.getByText("Day " + day + " of 5", { exact: true }).first()).toBeVisible();
    }
    await expect(adminScenario.getByText("Connection requests", { exact: true })).toBeVisible();
    async function choose(page: Page, name: string) {
      await page.goto(`${bengaluru}/picks`);
      const option = page.getByLabel(`Send ${name} a request`, { exact: true });
      await expect(option).not.toBeChecked();
      await option.check();
      await page.getByRole("button", { name: "Send connection requests" }).click();
      await expect(page.getByText("Your connection requests are sent.", { exact: false })).toBeVisible();
    }
    await choose(ari, "Dev");
    await ari.goto(connections);
    await expect(ari.getByText("No connections yet.")).toBeVisible();
    await expect(ari.getByRole("link", { name: "View meeting suggestions" })).toHaveCount(0);
    await choose(dev, "Ari");
    await dev.goto(connections);
    await dev.getByRole("link", { name: "Ari", exact: true }).click();
    await expect(dev.getByRole("heading", { name: "You found common ground." })).toBeVisible();
    const reveal = new URL(dev.url()).pathname;
    await ari.goto(reveal);
    for (const page of [ari, dev]) {
      await page.getByRole("link", { name: "Open private conversation" }).click();
      await expect(page.getByRole("link", { name: "View meeting suggestions" })).toBeVisible();
      await expect(page.getByText("Live updates connected", { exact: true })).toBeVisible();
    }
    await ari.getByRole("link", { name: "View meeting suggestions" }).click();
    await expect(ari.getByRole("heading", { name: "Make a plan" })).toBeVisible();
    await expect(ari.getByText("Local suggestions", { exact: true })).toBeVisible();
    await expect(ari.getByRole("link", { name: "Reserve a table" }).first()).toBeVisible();
    await ari.getByRole("link", { name: "Back to private chat" }).click();
    const privateMessage = "Synthetic release check in a private conversation.";
    await dev.getByLabel("Write a private message").fill(privateMessage);
    await dev.getByRole("button", { name: "Send", exact: true }).click();
    await expect(ari.getByText(privateMessage, { exact: true })).toBeVisible();
    await ari.locator("summary").filter({ hasText: "Safety options" }).click();
    await ari.getByRole("button", { name: "Unmatch", exact: true }).click();
    await ari.getByRole("button", { name: "Confirm unmatch" }).click();
    await expect(dev.getByText("This conversation is no longer available.")).toBeVisible();

    await anu.goto(chennai);
    await anu.getByText("Block Diya", { exact: true }).click();
    await anu.getByRole("button", { name: "Confirm block" }).click();
    await anu.goto("/dashboard/settings");
    await expect(anu.getByRole("button", { name: "Unblock Diya" })).toBeVisible();
    await anu.getByRole("button", { name: "Unblock Diya" }).click();
    await expect(anu.getByText("You haven’t blocked anyone.")).toBeVisible();
    await bala.goto(chat);
    const report = bala.getByRole("listitem").filter({ hasText: groupMessage });
    await report.getByText("Report message", { exact: true }).click();
    await report.getByLabel("Category").selectOption("spam");
    await report.getByLabel("What happened?").fill("Synthetic moderation check for release.");
    await report.getByRole("button", { name: "Send report" }).click();
    await expect(bala.getByText(groupMessage, { exact: true })).toHaveCount(0);
    await anu.goto("/admin/moderation");
    await expect(anu).toHaveURL(/\/forbidden$/);
    await admin.goto("/admin/moderation");
    const ticket = admin.getByRole("listitem").filter({ hasText: "Synthetic moderation check for release." });
    await ticket.getByText("View reported message").click();
    await expect(ticket.getByText(groupMessage, { exact: true })).toBeVisible();
    await ticket.getByLabel("Report status").selectOption("resolved");
    await ticket.getByLabel("Resolution note").fill("Reviewed the synthetic release fixture.");
    await ticket.getByRole("button", { name: "Save review" }).click();
    await expect(ticket).toHaveCount(0);

    await ari.goto("/dashboard/experiences");
    await ari.getByLabel("City").selectOption("Bengaluru");
    await ari.getByRole("button", { name: "Apply filters" }).click();
    await ari.getByRole("link", { name: "Filter Coffee & First Hellos", exact: true }).click();
    await ari.getByRole("link", { name: "Review ticket" }).click();
    await expect(ari.getByText("Demo checkout — no real payment will be processed.")).toBeVisible();
    await ari.getByRole("checkbox").check();
    await ari.getByRole("button", { name: "Confirm simulated payment" }).click();
    await expect(ari).toHaveURL(/\/bookings\?confirmed=/);
    await expect(ari.getByText("Your simulated ticket for", { exact: false })).toBeVisible();
    await ari.goto("/dashboard/table/passes");
    await ari.getByRole("checkbox").check();
    await ari.getByRole("button", { name: "Confirm simulated payment" }).click();
    await expect(ari).toHaveURL(/\/passes\?confirmed=/);
    await ari.getByRole("button", { name: "Opt in for an extra Table" }).click();
    await expect(ari.getByText("Opted in for an extra Table", { exact: false })).toBeVisible();
    await admin.setViewportSize({ width: 1280, height: 900 });
    await admin.goto("/admin");
    await expect(admin.getByRole("heading", { name: "Business dashboard" })).toBeVisible();
    await expect(admin.getByText("Total simulated platform revenue", { exact: true }).locator("..").locator("dd")).not.toHaveText("₹0");
    await expect(admin.locator(".recharts-surface").first()).toBeVisible();
    await screenshot(admin, "business.png");
    await admin.getByLabel("Eligible audience").fill("2000");
    await admin.getByLabel("Opt-in rate (%)").fill("25");
    await admin.getByLabel("Active user rate (%)").fill("40");
    await expect(admin.getByText(/^200 active users ·/)).toBeVisible();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});

test("isolated AI Lab and Tasha use normal authenticated routes", async ({ browser }) => {
  const adminPassword = process.env.MUTUALS_DEMO_ADMIN_PASSWORD;
  const memberPassword = process.env.MUTUALS_DEMO_PASSWORD;
  if (!adminPassword || !memberPassword) throw new Error("Set isolated demo credentials before running this test.");
  const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
  try {
    const [admin, member] = await Promise.all(contexts.map((context) => context.newPage()));
    await signIn(admin, "admin" + demoSuffix, adminPassword, "/admin/ai-lab");
    await expect(admin.getByRole("heading", { name: "Evaluator AI Lab" })).toBeVisible();
    await admin.getByRole("button", { name: "Test Gemini connection" }).click();
    await expect(admin.getByRole("status")).toHaveText("Missing provider configuration");
    await signIn(member, "seat3" + demoSuffix, memberPassword);
    await member.goto("/admin/ai-lab");
    await expect(member).toHaveURL(/\/forbidden$/);
    await member.goto("/dashboard/tasha");
    const consent = member.getByRole("button", { name: "Allow Gemini and continue" });
    if (await consent.isVisible()) await consent.click();
    await member.getByRole("button", { name: "New conversation" }).click();
    await expect(member).toHaveURL(/\?chat=/);
    await member.getByRole("textbox", { name: "Message Tasha" }).fill("Help me with a fictional opener.");
    await member.getByRole("button", { name: "Send", exact: true }).click();
    await expect(member.getByText("Live Gemini is not configured here.", { exact: false })).toBeVisible();
    member.once("dialog", (dialog) => dialog.accept());
    await member.getByRole("button", { name: "Delete chat" }).click();
    await expect(member).toHaveURL(/\/dashboard\/tasha$/);
    const changed = member.waitForResponse((response) => new URL(response.url()).pathname === "/api/account/ai-consent" && response.request().method() === "POST");
    await member.getByRole("button", { name: "Withdraw AI consent" }).click();
    expect(await (await changed).json()).toEqual({ granted: false });
    await expect(member.getByRole("status").filter({ hasText: "Tasha consent withdrawn." })).toBeVisible();
    await member.reload();
    await expect(consent).toBeVisible();
    await expect(member.getByRole("button", { name: "New conversation" })).toBeDisabled();
    await consent.click();
    await member.getByRole("link", { name: "Settings", exact: true }).filter({ visible: true }).click();
    await member.getByRole("button", { name: "Withdraw tasha chat consent" }).click();
    await expect(member.getByText("Tasha chat consent withdrawn.", { exact: true })).toBeVisible();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
