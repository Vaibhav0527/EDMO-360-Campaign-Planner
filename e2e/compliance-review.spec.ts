import { expect, test } from "@playwright/test";

test.describe("Step 6: Compliance Review & Server-Side Blocking Gates", () => {
  test("blocks Google >30 char headline, prohibited claims, and missing consent; fixes and passes review", async ({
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

    // Create brief + approve plan
    await page
      .getByRole("link", { name: "Campaign Planner", exact: true })
      .click();
    await expect(page).toHaveURL(/\/planner/);

    await page.getByRole("button", { name: "New Brief" }).click();
    const title = `Compliance Gate Verification ${Date.now()}`;
    await page.getByLabel("Academic Program").fill("Online MBA");
    await page.getByLabel("Event Title").fill(title);
    await page
      .getByLabel("Target Audience")
      .fill("Working managers exploring MBA programs");
    await page.getByLabel("Registration Goal").fill("100");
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

    // Generate assets
    await page.getByRole("button", { name: /Assets/ }).click();
    await page
      .getByRole("button", { name: /Generate Campaign Assets/i })
      .click();
    await expect(
      page.getByText(
        "Generated ad copy, shared landing page, and registration form.",
      ),
    ).toBeVisible({ timeout: 45000 });

    // Inject >30 char headline + prohibited claim on GOOGLE_SEARCH Ad Copy
    await page
      .getByRole("button", { name: /GOOGLE_SEARCH Ad Copy/i })
      .click();
    await page
      .getByLabel("Headline")
      .fill("Guaranteed admission to Online MBA webinar now");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText("Saved new asset version. Approval reset to Draft."),
    ).toBeVisible({ timeout: 25000 });

    // Attempt to approve -> blocked by server with 422
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(
      page.getByText("Asset approval blocked by compliance checks"),
    ).toBeVisible({ timeout: 25000 });
    await expect(page.getByText(/GOOGLE_HEADLINE_MAX_30/)).toBeVisible();
    await expect(
      page.getByText(/PROHIBITED_ADMISSION_GUARANTEE/),
    ).toBeVisible();

    // Also remove email consent on Registration Form
    await page
      .getByRole("button", { name: /Shared Registration Form/i })
      .click();
    await page
      .getByLabel("Include explicit email-consent field")
      .uncheck();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText("Saved new asset version. Approval reset to Draft."),
    ).toBeVisible({ timeout: 25000 });

    // Check Review screen shows both violations and blocks launch
    await page.getByRole("button", { name: /Review/ }).click();
    await expect(
      page.getByRole("heading", { name: /Compliance & Approval Review/i }),
    ).toBeVisible();
    await expect(page.getByText("Action Required")).toBeVisible();
    await expect(page.getByText(/GOOGLE_HEADLINE_MAX_30/)).toBeVisible();
    await expect(page.getByText(/MISSING_EMAIL_CONSENT_FIELD/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Proceed to Launch Gate" }),
    ).toBeDisabled();

    // Fix GOOGLE_SEARCH Ad Copy via Studio and approve
    await page.getByRole("button", { name: /Assets/ }).click();
    await page
      .getByRole("button", { name: /GOOGLE_SEARCH Ad Copy/i })
      .click();
    await page.getByLabel("Headline").fill("Online MBA Webinar");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText("Saved new asset version. Approval reset to Draft."),
    ).toBeVisible({ timeout: 25000 });
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.getByText("Asset approved.")).toBeVisible({
      timeout: 25000,
    });
  });
});
