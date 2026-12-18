import { expect, test } from "@playwright/test";

test.describe("Step 5: Asset Generation & Creative Editing Studio", () => {
  test("generates assets for approved plan, edits, approves, invalidates approval on edit/regenerate, and persists across reload", async ({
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

    // Create a fresh brief & approve plan via Planner
    await page
      .getByRole("link", { name: "Campaign Planner", exact: true })
      .click();
    await expect(page).toHaveURL(/\/planner/);

    await page.getByRole("button", { name: "New Brief" }).click();
    const title = `Asset Studio Verification ${Date.now()}`;
    await page.getByLabel("Academic Program").fill("Executive Leadership");
    await page.getByLabel("Event Title").fill(title);
    await page
      .getByLabel("Target Audience")
      .fill("Mid-career healthcare and technology directors");
    await page.getByLabel("Registration Goal").fill("90");
    await page.getByLabel("Paid Advertising Budget (USD)").fill("3000");
    await page
      .getByRole("button", { name: /Save & Generate Recommendations/i })
      .click();

    await expect(
      page.getByRole("heading", { name: "Channel Comparison" }),
    ).toBeVisible({ timeout: 25000 });

    await page
      .getByRole("button", { name: /Approve Campaign Plan/i })
      .click();
    await expect(
      page.getByText("Campaign plan approved and persisted."),
    ).toBeVisible({ timeout: 25000 });

    // Go to Assets stage and generate assets
    await page.getByRole("button", { name: /Assets/ }).click();
    await page
      .getByRole("button", { name: /Generate Campaign Assets/i })
      .click();

    await expect(
      page.getByText("Generated ad copy, shared landing page, and registration form."),
    ).toBeVisible({ timeout: 45000 });

    // Verify Shared Landing Page & Shared Registration Form exist in left nav
    await expect(
      page.getByRole("button", { name: /Shared Landing Page/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Shared Registration Form/i }),
    ).toBeVisible();

    // Approve first asset (v1)
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.getByText("Asset approved.")).toBeVisible({
      timeout: 25000,
    });
    await expect(page.getByText("APPROVED", { exact: true })).toBeVisible();

    // Edit the approved asset -> creates v2 and invalidates approval to DRAFT
    await page.getByLabel("Headline").fill("Executive Leadership Live");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText("Saved new asset version. Approval reset to Draft."),
    ).toBeVisible({ timeout: 25000 });
    await expect(page.getByText("DRAFT", { exact: true })).toBeVisible();
    await expect(page.getByText("Version History (2)")).toBeVisible();

    await expect(page.getByText("Manual edit", { exact: true })).toBeVisible();

    // Regenerate -> creates v3 and keeps DRAFT
    await page.getByRole("button", { name: "Regenerate", exact: true }).click();
    await expect(
      page.getByText(
        /Regenerated asset using (Gemini AI|Template Fallback)\. Approval reset to Draft\./,
      ),
    ).toBeVisible({ timeout: 25000 });
    await expect(page.getByText("Version History (3)")).toBeVisible();

    await expect(page.getByText("(Manual edit)", { exact: true })).toBeVisible();

    // Reload and confirm v3 persists from PostgreSQL
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Assets/ }).click();
    await expect(page.getByText("Version History (3)")).toBeVisible({
      timeout: 15000,
    });
  });
});
