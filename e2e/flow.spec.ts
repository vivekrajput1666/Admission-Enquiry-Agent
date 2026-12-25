import { expect, test, type BrowserContext } from "@playwright/test";

const password = process.env.ADMIN_PASSWORD;
// Every lead this test creates starts with this marker, so it can be cleaned up.
const name = `E2E Test ${Date.now()}`;

test("ask a question, send a lead, manage it in admin", async ({ page }) => {
  test.skip(!password, "ADMIN_PASSWORD is not set");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Ask admissions" }).click();
  const chat = page.getByRole("dialog", { name: "Admissions chat" });
  await chat.getByLabel("Your question").fill("What is the fee for the AI Engineering course?");
  await chat.getByRole("button", { name: "Send", exact: true }).click();
  await expect(chat.locator('[data-role="assistant"]').last()).toContainText("40,000");

  await chat.getByRole("button", { name: "Enquiry form" }).click();
  await chat.getByRole("button", { name: "Send enquiry" }).click();
  await expect(chat.getByText("Enter your name")).toBeVisible();
  await chat.getByLabel("Name").fill(name);
  await chat.getByLabel("Phone number").fill("9876543210");
  await chat.getByLabel("Course interest").selectOption("ai-engineering");
  await chat.getByLabel("Preferred call time").selectOption({ index: 1 });
  await chat.getByRole("checkbox").check();
  await chat.getByRole("button", { name: "Send enquiry" }).click();
  await expect(chat.getByText("your enquiry is in")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong password.")).toBeVisible();
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.getByLabel("Search by name, phone or notes").fill(name);
  const card = page.getByTestId("lead");
  await expect(card).toHaveCount(1);
  await card.getByLabel("Status").selectOption("Contacted");
  await card.getByLabel("Follow-up date").fill("2027-01-15");
  await card.getByLabel("Notes").fill("=1+1 called once");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(card.getByText("Saved.")).toBeVisible();

  await page.reload();
  await page.getByLabel("Search by name, phone or notes").fill(name);
  await expect(card.getByLabel("Status")).toHaveValue("Contacted");
  await expect(card.getByLabel("Notes")).toHaveValue("=1+1 called once");

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export CSV" }).click();
  const stream = await (await download).createReadStream();
  let csv = "";
  for await (const chunk of stream) csv += chunk;
  expect(csv).toContain(name);
  expect(csv).toContain("'=1+1 called once");

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  expect((await page.request.get("/api/admin/leads")).status()).toBe(401);
  expect(errors).toEqual([]);
});

// Sign in once and share the session, so the login rate limit is not tripped.
let session: Awaited<ReturnType<BrowserContext["cookies"]>> = [];

for (const [width, height] of [[360, 740], [390, 844], [768, 1024], [1440, 900]]) {
  test(`layout at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

    await page.goto("/");
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `screenshots/home-${width}.png`, fullPage: true });
    await page.screenshot({ path: `screenshots/hero-${width}.png` });

    await page.getByRole("button", { name: "Chat with us" }).click();
    const chat = page.getByRole("dialog");
    await chat.getByRole("button", { name: "Batch timings?" }).click();
    await expect(chat.locator('[data-role="assistant"]').last()).toContainText(/weekend/i);
    if (width < 640) expect((await chat.boundingBox())!.width).toBe(width);
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `screenshots/chat-${width}.png` });

    await page.goto("/admin/login");
    expect(await overflow()).toBeLessThanOrEqual(0);
    if (!password) return;
    if (session.length) {
      await context.addCookies(session);
      await page.goto("/admin");
    } else {
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page).toHaveURL(/\/admin$/);
      session = await context.cookies();
    }
    await expect(page.getByRole("heading", { name: "Admissions leads" })).toBeVisible();
    await expect(page.getByText(/^Showing \d+/)).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `screenshots/admin-${width}.png` });
  });
}

test("forms cannot be submitted before the page is ready", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/admin/login");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Send enquiry" })).toBeDisabled();
  await context.close();
});
