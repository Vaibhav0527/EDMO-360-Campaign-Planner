import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const DOCS_SCREENSHOT_DIR = path.resolve(process.cwd(), process.env.UPDATE_DOCS_SCREENSHOTS === "1" ? "docs/screenshots" : "test-results/showcase");
fs.mkdirSync(DOCS_SCREENSHOT_DIR, { recursive: true });

async function captureLayouts(page: Page, screen: string) {
  for (const [device, width, height] of [
    ["mobile", 390, 844], ["tablet", 768, 1024], ["desktop", 1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await expect.poll(() => page.evaluate(() =>
      document.documentElement.scrollWidth - window.innerWidth
    ), { message: `${screen} overflows on ${device}` }).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: path.join(DOCS_SCREENSHOT_DIR, `${screen}-${device}.png`),
      fullPage: true, animations: "disabled",
    });
  }
}

test.describe("Final Verification: Complete Marketing E2E Workflow & Admissions RBAC", () => {
  test("full workflow: login -> brief -> recommendations -> budget edit -> approve plan -> assets -> compliance failure -> fix -> approve all -> simulated launch -> audit log", async ({
    page,
  }) => {
    test.setTimeout(300000);

    // 1. Desktop (1440x900) Login
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");
    await captureLayouts(page, "login");

    await page
      .getByLabel("University Email")
      .fill("maya.chen@connected.example.edu");
    await page.getByLabel("Password").fill("Marketing@2026!");
    await page.getByRole("button", { name: /Sign in to Workspace/i }).click();
    await expect(page).toHaveURL("http://localhost:3100/", { timeout: 20000 });
    await expect(
      page.getByRole("heading", { name: "Campaign Overview" }),
    ).toBeVisible();
    await captureLayouts(page, "overview");

    // 2. Create Brief & Generate Recommendations
    await page
      .getByRole("link", { name: "Campaign Planner", exact: true })
      .click();
    await expect(page).toHaveURL(/\/planner/);
    await page.getByRole("button", { name: "New Brief" }).click();

    await captureLayouts(page, "brief");
    const title = `Final Audit MBA Webinar ${Date.now()}`;
    await page.getByLabel("Event Type").selectOption("Webinar");
    await page.getByLabel("Academic Program").fill("Online MBA");
    await page.getByLabel("Event Title").fill(title);
    await page.getByLabel("Timezone").selectOption("America/New_York");
    await page
      .getByLabel("Target Audience")
      .fill("Working professionals exploring graduate business degrees");
    await page.getByLabel("Registration Goal").fill("90");
    await page.getByLabel("Paid Advertising Budget (USD)").fill("2500");

    await page
      .getByRole("button", { name: /Save & Generate Recommendations/i })
      .click();

    await expect(
      page.getByRole("heading", { name: "Channel Comparison" }),
    ).toBeVisible({ timeout: 30000 });

    // 3. Edit Budgets & Approve Plan (keep LINKEDIN & GOOGLE_SEARCH selected for fast 4-asset approval)
    await page.getByLabel("Select META").uncheck();
    await page.getByLabel("Select RETARGETING").uncheck();
    await page.getByLabel("Select EMAIL").uncheck();
    await page.getByLabel("LINKEDIN budget").fill("1280");
    await page.getByLabel("GOOGLE_SEARCH budget").fill("1200");

    await captureLayouts(page, "planner-plan");

    await page
      .getByRole("button", { name: /Approve Campaign Plan/i })
      .click();
    await expect(
      page.getByText("Campaign plan approved and persisted."),
    ).toBeVisible({ timeout: 45000 });

    // 4. Generate Assets
    await page.getByRole("button", { name: /Assets/ }).click();
    await page
      .getByRole("button", { name: /Generate Campaign Assets/i })
      .click();
    await expect(
      page.getByText(
        "Generated ad copy, shared landing page, and registration form.",
      ),
    ).toBeVisible({ timeout: 45000 });
    await captureLayouts(page, "asset-studio");

    // 5. Trigger Compliance Failure on Google Search (>30 char headline)
    await page
      .getByRole("button", { name: /GOOGLE_SEARCH Ad Copy/i })
      .click();
    await page
      .getByLabel("Headline")
      .fill("Guaranteed admission to Online MBA webinar now");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText("Saved new asset version. Approval reset to Draft."),
    ).toBeVisible({ timeout: 45000 });

    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(
      page.getByText("Asset approval blocked by compliance checks"),
    ).toBeVisible({ timeout: 25000 });
    await captureLayouts(page, "compliance-blocked");

    // 6. Correct Content & Approve All Assets
    await page.getByLabel("Headline").fill("Online MBA Live Webinar");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText("Saved new asset version. Approval reset to Draft."),
    ).toBeVisible({ timeout: 45000 });

    await page.getByRole("button", { name: /Review/ }).click();
    const approveBtns = page.getByRole("button", {
      name: "Approve",
      exact: true,
    });
    while ((await approveBtns.count()) > 0) {
      await approveBtns.first().click();
      await page.waitForTimeout(1000);
    }
    await expect(
      page.getByText("Ready to Launch", { exact: true }),
    ).toBeVisible({ timeout: 25000 });
    await captureLayouts(page, "review-ready");

    // 7. Confirm Simulated Launch
    await page.getByRole("button", { name: "Proceed to Launch Gate" }).click();
    await page
      .getByRole("button", { name: "Launch Simulated Campaign" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await captureLayouts(page, "launch-confirm");
    await page
      .getByRole("button", { name: "Confirm Simulated Launch" })
      .click();
    await expect(
      page.getByText(/Simulated Live · SIMULATED_LIVE/i),
    ).toBeVisible({ timeout: 30000 });
    await captureLayouts(page, "launch-live");

    // 8. Inspect Audit Logs
    await page
      .getByRole("link", { name: "Activity Log", exact: true })
      .click();
    await expect(page).toHaveURL(/\/activity/);
    await page.getByLabel("Action:").selectOption("CAMPAIGN_LAUNCHED");
    await expect(
      page.getByRole("cell", { name: "CAMPAIGN_LAUNCHED" }).first(),
    ).toBeVisible();
    await captureLayouts(page, "activity-log");
  });

  test("admissions role is denied through UI, direct URLs, and APIs", async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");
    await page
      .getByLabel("University Email")
      .fill("alex.rivera@connected.example.edu");
    await page.getByLabel("Password").fill("Admissions@2026!");
    await page.getByRole("button", { name: /Sign in to Workspace/i }).click();
    await expect(page).toHaveURL(/\/access-denied/, { timeout: 20000 });
    await captureLayouts(page, "access-denied");

    await page.goto("/planner");
    await expect(page).toHaveURL(/\/access-denied/);

    const apiCampaigns = await page.request.get("/api/campaigns");
    expect(apiCampaigns.status()).toBe(403);
    const apiActivity = await page.request.get("/api/activity");
    expect(apiActivity.status()).toBe(403);
  });
});
