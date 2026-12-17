import { expect, test } from "@playwright/test";

test.use({ timezoneId: "Asia/Kolkata" });

test.describe("Steps 3 & 4: Event Brief, Recommendations & Plan Approval", () => {
  test("creates brief with timezone, generates recommendations, edits budgets, approves plan, and revokes stale approval on edit", async ({
    page,
  }) => {
    test.setTimeout(120000);
    // Sign in as Marketing user
    await page.goto("/login");
    await page
      .getByLabel("University Email")
      .fill("maya.chen@connected.example.edu");
    await page.getByLabel("Password").fill("Marketing@2026!");
    await page.getByRole("button", { name: /Sign in to Workspace/i }).click();
    await expect(page).toHaveURL("http://localhost:3100/", { timeout: 15000 });

    // Navigate to Planner and start a new brief
    await page
      .getByRole("link", { name: "Campaign Planner", exact: true })
      .click();
    await expect(page).toHaveURL(/\/planner/);
    await expect(
      page.getByRole("heading", { name: "Campaign Planner" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "New Brief" }).click();
    const uniqueTitle = `MS Data Science Virtual Open House ${Date.now()}`;
    await page.getByLabel("Event Type").selectOption("Info Session");
    await page.getByLabel("Academic Program").fill("MS Data Science");
    await page.getByLabel("Event Title").fill(uniqueTitle);
    await page.locator("#brief-datetime").fill("2027-02-15T18:00");
    await page.getByLabel("Timezone").selectOption("America/Chicago");
    await page
      .getByLabel("Target Audience")
      .fill("Quantitative analysts and software engineers");
    await page.getByLabel("Registration Goal").fill("80");
    await page.getByLabel("Paid Advertising Budget (USD)").fill("2000");

    // Save & Generate Recommendations
    await page
      .getByRole("button", { name: /Save & Generate Recommendations/i })
      .click();

    await expect(
      page.getByRole("heading", { name: "Channel Comparison" }),
    ).toBeVisible({ timeout: 25000 });
    await expect(
      page.getByText(/fictional planning assumptions/i),
    ).toBeVisible();

    // Verify reload recovery preserves briefId in URL and loads recommendations
    await expect(page).toHaveURL(/briefId=/);
    const briefUrl = page.url();
    await page.reload();
    await page.getByRole("button", { name: /Plan/ }).click();
    await expect(
      page.getByRole("heading", { name: "Channel Comparison" }),
    ).toBeVisible();

    // Verify server-side over-budget rejection via API
    const briefId = new URL(briefUrl).searchParams.get("briefId")!;
    const detailRes = await page.request.get(`/api/campaigns/${briefId}`);
    expect(detailRes.status()).toBe(200);
    const detailJson = await detailRes.json();
    expect(detailJson.brief.dateTime).toBe("2027-02-16T00:00:00.000Z");
    expect(detailJson.brief.timezone).toBe("America/Chicago");
    const firstPaidRec = detailJson.brief.recommendations.find(
      (r: { costPerRegistration: string }) => Number(r.costPerRegistration) > 0,
    );

    const overBudgetRes = await page.request.post(
      `/api/campaigns/${briefId}/plan/approve`,
      {
        data: {
          selections: [
            {
              recommendationId: firstPaidRec.id,
              editedBudget: 5000,
              isSelected: true,
            },
          ],
        },
      },
    );
    expect(overBudgetRes.status()).toBe(400);

    // Edit budget in UI and verify real-time summary updates
    const linkedinBudgetInput = page.getByLabel("LINKEDIN budget");
    await linkedinBudgetInput.fill("960"); // floor(960 / 32) = 30
    await expect(page.getByText("Selected Budget")).toBeVisible();

    // Approve Campaign Plan
    await page
      .getByRole("button", { name: /Approve Campaign Plan/i })
      .click();
    await expect(
      page.getByText("Campaign plan approved and persisted."),
    ).toBeVisible({ timeout: 25000 });

    // Reload and confirm Approved badge persists from PostgreSQL
    await page.reload();
    await page.getByRole("button", { name: /Plan/ }).click();
    await expect(page.getByText("Approved", { exact: true })).toBeVisible();

    // Materially edit the brief and verify stale approval is revoked
    await page.getByRole("button", { name: "Brief", exact: true }).click();
    await page.getByLabel("Paid Advertising Budget (USD)").fill("2500");
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(
      page.getByText("Event brief draft saved to PostgreSQL."),
    ).toBeVisible({ timeout: 25000 });

    await page.getByRole("button", { name: /Plan/ }).click();
    await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  });
});
