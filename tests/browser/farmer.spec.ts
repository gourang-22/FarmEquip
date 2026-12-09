import { test, expect, type Page } from "@playwright/test";
async function enter(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Explore as Farmer" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Demo farmer." }),
  ).toBeVisible({ timeout: 30000 });
}
test("discover, save, compare, estimate, request and cancel", async ({
  page,
}, info) => {
  test.setTimeout(100000);
  await page.setViewportSize({ width: 1440, height: 960 });
  await enter(page);
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".machine").first().waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath("dashboard.png") });
  await page.goto("/farmer/equipment");
  await expect(page.getByText("36 listings")).toBeVisible();
  await page.getByRole("link", { name: "Tractors", exact: true }).click();
  await page.getByLabel("Search marketplace").fill("Swaraj");
  await expect(page.getByText("1 listing", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Maximum ₹").fill("3000");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/max=3000/);
  await page.getByLabel("Sort equipment").selectOption("low");
  await expect(page).toHaveURL(/sort=low/);
  const machine = "Swaraj 963 FE";
  await page
    .getByRole("button", { name: "Save " + machine, exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Unsave " + machine, exact: true }),
  ).toBeVisible();
  await page.goto("/farmer/saved");
  await page.getByRole("button", { name: "Compare " + machine }).click();
  await page.locator(".compareTray").click();
  await expect(page.getByText("Daily rental rate")).toBeVisible();
  await page.getByRole("link", { name: machine, exact: true }).click();
  await page.getByRole("button", { name: "Enlarge equipment image" }).click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Next month" }).click();
  const days = page.locator(".days button:enabled");
  await days.nth(1).click();
  await days.nth(2).click();
  await page.getByRole("button", { name: "Review booking request" }).click();
  await page.getByRole("button", { name: "Submit rental request" }).click();
  await expect(
    page.getByRole("heading", { name: "Request submitted" }),
  ).toBeVisible();
  await expect(page.locator(".statusPill")).toHaveText("Pending");
  await page.reload();
  await page.getByRole("button", { name: "Cancel request" }).click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.locator(".statusPill")).toHaveText("Cancelled");
  await page.goto("/farmer/notifications");
  await expect(
    page.getByRole("main").getByText("Request cancelled", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.locator(".activityRow.unread")).toHaveCount(0);
});
test("mobile farmer navigation, editable profile and eligible review", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await enter(page);
  await page.getByRole("button", { name: "Open farmer navigation" }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Profile and Settings" })
    .click();
  await page.getByLabel("Full name").fill("Demo grower");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Profile updated" }),
  ).toBeVisible();
  await page.goto("/farmer/dashboard");
  await expect(
    page.getByRole("heading", { name: "Welcome, Demo grower." }),
  ).toBeVisible();
  await page.goto("/farmer/reviews");
  await page.getByLabel("Feedback (optional)").fill("Good field preparation.");
  await page.getByRole("button", { name: "Submit review" }).click();
  await expect(
    page.getByRole("button", { name: "Update review" }),
  ).toBeVisible();
  await page.goto("/farmer/equipment");
  await expect(page.getByText("36 listings")).toBeVisible();
  await page.screenshot({ path: info.outputPath("mobile-market.png") });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByLabel("Search marketplace").fill("unmatchedxyz");
  await expect(
    page.getByRole("heading", { name: "No equipment matches" }),
  ).toBeVisible();
});
