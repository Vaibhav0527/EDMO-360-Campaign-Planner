import { expect, test } from "@playwright/test";

test("offline chat preserves explicit fields and QA visibility can be toggled", async ({ page }) => {
  test.skip(process.env.TEXT_GENERATOR_PROVIDER !== "template", "Requires an offline test server");
  await page.goto("/login");
  await page.getByRole("button", { name: /Maya Chen/ }).click();
  await page.getByRole("button", { name: "Sign in to Workspace" }).click();
  await page.getByRole("link", { name: "Campaign Planner", exact: true }).click();
  await page.getByRole("button", { name: "New Brief" }).click();
  await page.getByRole("button", { name: "Assistant", exact: true }).click();
  await page.getByLabel("Campaign assistant prompt").fill(
    "Plan a webinar for the MS Analytics on April 14, 2028 with $2,500. Title: QA Analytics Lab. Audience: retail analysts learning forecasting. Goal: 80 registrations. Time: 6 PM New York.",
  );
  await page.getByRole("button", { name: "Send command" }).click();
  await expect(page.getByText("Source: Template Fallback")).toBeVisible();
  await expect(page.getByLabel("Event Title")).toHaveValue("QA Analytics Lab");
  await expect(page.getByLabel("Target Audience")).toHaveValue("retail analysts learning forecasting");
  await page.reload();
  await expect(page.getByLabel("Event Title")).toHaveValue("QA Analytics Lab");
  await page.getByRole("link", { name: "Campaign Overview" }).click();
  await expect(page.getByRole("link", { name: "Show test campaigns" })).toBeVisible();
  await expect(page.getByText("QA Analytics Lab", { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Show test campaigns" }).click();
  await expect(page.getByText("QA Analytics Lab", { exact: true }).first()).toBeVisible();
});
