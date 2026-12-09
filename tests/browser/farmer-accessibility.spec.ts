import { test, expect } from "@playwright/test";
test("tablet filters, denied gallery image and keyboard navigation", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Explore as Farmer" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Demo farmer." }),
  ).toBeVisible({ timeout: 30000 });
  await page.goto("/farmer/equipment");
  await expect(page.getByText("36 listings")).toBeVisible();
  await page.getByRole("link", { name: "List view" }).click();
  await expect(page.locator(".listView")).toBeVisible();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Marketplace filters" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await page.getByRole("link", { name: "Grid view" }).click();
  await expect(page.locator(".machineGrid:not(.listView)")).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("tablet-market.png") });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const href = await page.locator(".machine h3 a").first().getAttribute("href");
  await page.route("**/_next/image?**", (route) => route.abort());
  await page.goto(href!);
  await expect(page.locator(".galleryMain .fallback")).toBeVisible();
});
