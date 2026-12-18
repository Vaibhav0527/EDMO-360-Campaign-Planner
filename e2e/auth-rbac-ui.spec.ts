import { existsSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve("test-results", "screenshots");
async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return (
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth
    );
  });
  expect(overflow).toBe(false);
}

async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("University Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /Sign in to Workspace/i }).click();
}

test.describe("EDMO 360 Step 2: DB Health, Auth, RBAC & Responsive UI", () => {
  test("1. Health endpoint returns 200 and connected database without leaking internals", async ({
    request,
  }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.database).toBe("connected");
    expect(body.error).toBeUndefined();
  });

  test("2. Unauthenticated requests are redirected in UI and rejected with 401 on APIs", async ({
    page,
    request,
  }) => {
    const apiCampaigns = await request.get("/api/campaigns");
    expect(apiCampaigns.status()).toBe(401);

    const apiActivity = await request.get("/api/activity");
    expect(apiActivity.status()).toBe(401);

    await page.goto("/planner");
    await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fplanner/);
  });

  test("3. Invalid credentials show error and unsafe callbackUrl is sanitized", async ({
    page,
  }) => {
    await page.goto("/login?callbackUrl=//evil.example.com");
    await page.getByLabel("University Email").fill("maya.chen@connected.example.edu");
    await page.getByLabel("Password").fill("WrongPassword!");
    await page.getByRole("button", { name: /Sign in to Workspace/i }).click();
    await expect(
      page.getByText("Invalid email or password. Please verify your credentials."),
    ).toBeVisible({ timeout: 15000 });

    await page.getByLabel("Password").fill("Marketing@2026!");
    await page.getByRole("button", { name: /Sign in to Workspace/i }).click();
    await expect(page).toHaveURL("http://localhost:3100/", { timeout: 15000 });
  });

  test("4. Marketing user full flow, session persistence, logout, and back-navigation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "01-login-desktop.png"),
      fullPage: true,
    });

    await loginAs(
      page,
      "maya.chen@connected.example.edu",
      "Marketing@2026!",
    );
    await expect(page).toHaveURL("http://localhost:3100/", { timeout: 15000 });
    await expect(
      page.getByRole("heading", { name: "Campaign Overview" }),
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Session persists across hard reload
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Campaign Overview" }),
    ).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "02-overview-desktop.png"),
      fullPage: true,
    });

    // Protected APIs return 200 for Marketing
    const apiRes = await page.request.get("/api/campaigns");
    expect(apiRes.status()).toBe(200);

    // Planner navigation & workflow stages
    await page
      .getByRole("link", { name: "Campaign Planner", exact: true })
      .click();
    await expect(page).toHaveURL(/\/planner/);
    await expect(
      page.getByRole("heading", { name: "Campaign Planner" }),
    ).toBeVisible();
    const briefSelect = page.getByLabel("Brief:");
    const mbaOption = await briefSelect
      .locator("option", { hasText: "Online MBA Spring Information Webinar" })
      .first()
      .getAttribute("value");
    if (mbaOption) {
      await briefSelect.selectOption(mbaOption);
    }
    await page.getByRole("button", { name: /Plan/ }).click();
    await expect(
      page.getByRole("heading", { name: "Channel Comparison" }),
    ).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "03-planner-desktop.png"),
      fullPage: true,
    });

    // Activity Log
    await page.getByRole("link", { name: "Activity Log" }).click();
    await expect(page).toHaveURL(/\/activity/);
    await expect(
      page.getByRole("heading", { name: "Activity Log" }),
    ).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "04-activity-desktop.png"),
      fullPage: true,
    });

    // Profile & Logout
    await page.getByRole("link", { name: "Profile & Session" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(
      page.getByRole("heading", { name: "Profile & Session" }),
    ).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "05-profile-desktop.png"),
      fullPage: true,
    });

    await page
      .getByRole("main")
      .getByRole("button", { name: /Sign out/i })
      .click();
    await expect(page).toHaveURL(/\/login/);

    // Browser back-navigation after logout must not reveal protected page
    await page.goBack();
    await expect(page).toHaveURL(/\/login/);
  });

  test("5. Auth.js rejects an expired session on both UI and API", async ({ page, baseURL }) => {
    if (!process.env.AUTH_SECRET && existsSync(".env")) process.loadEnvFile(".env");
    const secret = process.env.AUTH_SECRET;
    if (!secret || !baseURL) throw new Error("Missing AUTH_SECRET or Playwright baseURL");
    const { encode } = await import("next-auth/jwt");
    const name = "authjs.session-token";
    const value = await encode({
      secret, salt: name, maxAge: -120,
      token: { sub: "expired-test", id: "expired-test", role: "MARKETING" },
    });
    await page.context().addCookies([{ name, value, url: baseURL, httpOnly: true }]);
    expect((await page.context().cookies()).some(c => c.name === name)).toBe(true);
    const apiRes = await page.request.get("/api/campaigns");
    expect(apiRes.status()).toBe(401);

    // The API may clear rejected cookies. Send the expired token again for the UI.
    await page.context().addCookies([{ name, value, url: baseURL, httpOnly: true }]);
    await page.goto("/planner");
    await expect(page).toHaveURL(/\/login/);
  });
  test("6. Admissions user is blocked from planner UI, direct URLs, and APIs (403)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(
      page,
      "alex.rivera@connected.example.edu",
      "Admissions@2026!",
    );
    await expect(page).toHaveURL(/\/access-denied/, { timeout: 15000 });
    await expect(
      page.getByRole("heading", { name: "Campaign Planner Access Denied" }),
    ).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "06-access-denied-desktop.png"),
      fullPage: true,
    });

    // Direct URL protection
    for (const restrictedPath of ["/", "/planner", "/activity"]) {
      await page.goto(restrictedPath);
      await expect(page).toHaveURL(/\/access-denied/);
    }

    // Server-side API enforcement
    const campaignsRes = await page.request.get("/api/campaigns");
    expect(campaignsRes.status()).toBe(403);
    const activityRes = await page.request.get("/api/activity");
    expect(activityRes.status()).toBe(403);

    // Profile remains accessible for viewing role and logging out
    await page.getByRole("link", { name: "View Profile" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await page
      .getByRole("main")
      .getByRole("button", { name: /Sign out/i })
      .click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("7. Responsive layout checks at Tablet (768x1024) and Mobile (390x844)", async ({
    page,
  }) => {
    await loginAs(
      page,
      "maya.chen@connected.example.edu",
      "Marketing@2026!",
    );
    await expect(page).toHaveURL("http://localhost:3100/", { timeout: 15000 });
    await expect(
      page.getByRole("heading", { name: "Campaign Overview" }),
    ).toBeVisible();

    // Tablet 768x1024
    await page.setViewportSize({ width: 768, height: 1024 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "07-overview-tablet.png"),
      fullPage: true,
    });

    // Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "08-overview-mobile.png"),
      fullPage: true,
    });

    // Open mobile navigation drawer
    await page.getByRole("button", { name: "Open navigation" }).click();
    const mobilePlannerLink = page
      .getByRole("link", { name: "Campaign Planner", exact: true })
      .last();
    await expect(mobilePlannerLink).toBeVisible();
    await mobilePlannerLink.click();
    await expect(page).toHaveURL(/\/planner/);
    await expect(
      page.getByRole("heading", { name: "Campaign Planner" }),
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "09-planner-mobile.png"),
      fullPage: true,
    });
  });
});

test("Dashboard logout keeps protected APIs closed after pending prefetches", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Maya Chen/ }).click();
  await page.getByRole("button", { name: /Sign in to Workspace/i }).click();
  await expect(page.getByRole("heading", { name: "Campaign Overview" })).toBeVisible();
  const pending = page.request.get("/planner", { headers: { "next-router-prefetch": "1" } });
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await pending;
  for (const route of ["/api/campaigns", "/api/activity"]) {
    expect((await page.request.get(route)).status()).toBe(401);
  }
  await page.goto("/planner");
  await expect(page).toHaveURL(/\/login/);
});
