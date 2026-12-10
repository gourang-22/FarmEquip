import { test, expect } from "@playwright/test";
test("owner publishes equipment and completes a shared rental", async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore as Equipment Owner" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Nira Farm Services" }),
  ).toBeVisible({ timeout: 30000 });
  await page.goto("/owner/add");
  const field = (s: string) => page.getByLabel(s, { exact: true });
  const next = () =>
    page.getByRole("button", { name: "Continue", exact: true }).click();
  await field("Equipment name").fill("Orchard test tractor");
  await field("Brand").fill("Orchard");
  await field("Model").fill("40");
  await field("Description").fill("Compact machine for orchard work.");
  await next();
  await field("Power (hp)").fill("40");
  await field("Drive").fill("4WD");
  await field("Fuel type").fill("Diesel");
  await next();
  await expect(
    page.getByRole("heading", { level: 2, name: "Photographs" }),
  ).toBeVisible({ timeout: 15000 });
  await page.reload();
  await field("Upload equipment photos").setInputFiles(
    "public/images/tractors.webp",
  );
  await expect(page.getByText("Cover photograph")).toBeVisible();
  await next();
  await page.getByLabel(/Daily rental price/).fill("1850");
  await next();
  await next();
  await next();
  await page.getByRole("button", { name: "Publish listing" }).click();
  await page.getByRole("button", { name: "Preview as farmer" }).click();
  await expect(page).toHaveURL(/\/farmer\/equipment\//);
  const listing = new URL(page.url()).pathname.split("/").pop()!;
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Orchard test tractor",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next month" }).click();
  const days = page.locator(".days button:enabled");
  await days.nth(1).click();
  await days.nth(2).click();
  await page.getByRole("button", { name: "Review booking request" }).click();
  await page.getByRole("button", { name: "Submit rental request" }).click();
  await expect(
    page.getByRole("heading", { name: "Request submitted" }),
  ).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const swap = async (role: string) => {
    await page
      .locator(".farmSide")
      .getByRole("button", { name: "Switch to " + role + " demo" })
      .click();
    await expect(page).toHaveURL(new RegExp(role + "/dashboard"));
  };
  await swap("owner");
  await page.goto("/owner/requests");
  await page
    .locator('a[href="/owner/history/' + id + '"]')
    .filter({ visible: true })
    .last()
    .click();
  await page.getByRole("button", { name: "Accept request" }).click();
  await page.getByRole("button", { name: "Confirm accepted" }).click();
  await expect(page.locator(".statusPill")).toHaveText("Accepted");
  await swap("farmer");
  await page.goto("/farmer/bookings/" + id);
  await expect(page.locator(".statusPill")).toHaveText("Accepted");
  await swap("owner");
  await page.goto("/owner/history/" + id);
  for (const [label, status] of [
    ["Start rental", "active"],
    ["Complete rental", "completed"],
  ]) {
    await page.getByRole("button", { name: label }).click();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Confirm " + status }).click();
    await expect(page.locator(".statusPill")).toHaveText(
      new RegExp(status, "i"),
    );
  }
  await swap("farmer");
  await page.goto("/farmer/reviews");
  await page
    .getByLabel("Feedback (optional)")
    .first()
    .fill("Excellent orchard handling.");
  await page.getByRole("button", { name: "Submit review" }).first().click();
  await expect(
    page.getByRole("button", { name: "Update review" }).first(),
  ).toBeVisible();
  await swap("owner");
  await page.goto("/owner/reviews");
  await expect(page.getByText("Excellent orchard handling.")).toBeVisible();
  await page.goto("/owner/equipment/" + listing + "/edit");
  await next();
  await next();
  await next();
  await page.getByLabel(/Daily rental price/).fill("2100");
  await next();
  await next();
  await next();
  await page.getByRole("button", { name: "Save listing" }).click();
  await page.getByRole("button", { name: "Preview as farmer" }).click();
  await expect(page.locator(".rate").first()).toContainText("2,100");
  await swap("owner");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/owner/dashboard");
  await page.getByRole("button", { name: "Open owner navigation" }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Earnings and Analytics" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Earnings and analytics" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
