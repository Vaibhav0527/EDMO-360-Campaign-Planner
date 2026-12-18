import { expect, test } from "@playwright/test";

test.describe("Step 7: Simulated Launch & Activity Log", () => {
  test("launches approved campaign via confirmation dialog, enforces idempotency, and records audit trail", async ({
    page,
  }) => {
    test.setTimeout(240000);

    await page.goto("/login");
    await page
      .getByLabel("University Email")
      .fill("maya.chen@connected.example.edu");
    await page.getByLabel("Password").fill("Marketing@2026!");
    await page.getByRole("button", { name: /Sign in to Workspace/i }).click();
    await expect(page).toHaveURL("http://localhost:3100/", { timeout: 15000 });

    // Setup brief + approved plan + generated assets via API for speed
    const title = `Launch Readiness Verification ${Date.now()}`;
    const createRes = await page.request.post("/api/campaigns", {
      data: {
        eventType: "Webinar",
        program: "Online MBA",
        title,
        dateTime: "2027-02-15T18:00:00.000Z",
        timezone: "America/New_York",
        audience: "Working managers exploring MBA options",
        registrationGoal: 100,
        paidBudget: 2500,
        generateRecommendations: true,
      },
    });
    expect(createRes.status()).toBe(201);
    const { brief } = await createRes.json();

    const approvePlanRes = await page.request.post(
      `/api/campaigns/${brief.id}/plan/approve`,
      {
        data: {
          selections: brief.recommendations.map(
            (r: { id: string; channel: string; editedBudget: number }) => ({
              recommendationId: r.id,
              editedBudget: r.channel === "LINKEDIN" ? r.editedBudget : 0,
              isSelected: r.channel === "LINKEDIN",
            }),
          ),
        },
      },
    );
    expect(approvePlanRes.status()).toBe(200);

    const genAssetsRes = await page.request.post(
      `/api/campaigns/${brief.id}/assets/generate`,
    );
    expect(genAssetsRes.status()).toBe(200);
    const { brief: briefWithAssets } = await genAssetsRes.json();

    // Approve all but the last asset via API
    const assetsToPreApprove = briefWithAssets.assets.slice(0, -1);
    for (const asset of assetsToPreApprove) {
      const appRes = await page.request.post(
        `/api/campaigns/${brief.id}/assets/${asset.id}/approve`,
      );
      expect(appRes.status()).toBe(200);
    }

    // Open planner at this brief
    await page.goto(`/planner?briefId=${brief.id}`, {
      waitUntil: "domcontentloaded",
    });

    // Launch must be disabled before all assets are approved
    await page.getByRole("button", { name: /Launch/ }).click();
    await expect(
      page.getByRole("button", { name: "Launch Simulated Campaign" }),
    ).toBeDisabled();

    // Approve final asset via Review screen
    await page.getByRole("button", { name: /Review/ }).click();
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(
      page.getByText("Ready to Launch", { exact: true }),
    ).toBeVisible({ timeout: 25000 });
    await page.getByRole("button", { name: "Proceed to Launch Gate" }).click();

    // Confirm simulated launch via dialog
    await expect(
      page.getByRole("button", { name: "Launch Simulated Campaign" }),
    ).toBeEnabled();
    await page
      .getByRole("button", { name: "Launch Simulated Campaign" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page
      .getByRole("button", { name: "Confirm Simulated Launch" })
      .click();

    await expect(
      page.getByText(/Simulated Live · SIMULATED_LIVE/i),
    ).toBeVisible({ timeout: 30000 });
    await expect(
      page.getByText(/Simulated launch only — no external ad platforms/i),
    ).toBeVisible();

    // Idempotent duplicate API launch returns 200 with alreadyLaunched: true
    const dupRes = await page.request.post(`/api/campaigns/${brief.id}/launch`);
    expect(dupRes.status()).toBe(200);
    const dupJson = await dupRes.json();
    expect(dupJson.alreadyLaunched).toBe(true);

    // Reload and confirm Simulated Live summary persists
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Launch/ }).click();
    await expect(
      page.getByText(/Simulated Live · SIMULATED_LIVE/i),
    ).toBeVisible({ timeout: 15000 });

    // Verify Activity Log records CAMPAIGN_LAUNCHED and supports action filtering
    await page
      .getByRole("link", { name: "Activity Log", exact: true })
      .click();
    await expect(page).toHaveURL(/\/activity/);
    await page.getByLabel("Action:").selectOption("CAMPAIGN_LAUNCHED");
    await expect(
      page.getByRole("cell", { name: "CAMPAIGN_LAUNCHED" }).first(),
    ).toBeVisible();
  });
});
