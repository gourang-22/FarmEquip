import { expect, test } from "@playwright/test";
test("field navigation follows the section and the tour restores focus after closing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Home", exact: true }),
  ).toHaveAttribute("aria-current", "location");
  await page.getByRole("link", { name: "Scroll to equipment" }).click();
  await expect(
    page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Explore Equipment" }),
  ).toHaveAttribute("aria-current", "location");
  const trigger = page.getByRole("button", { name: "Start walkthrough" });
  await trigger.click();
  await page.getByRole("button", { name: "Close walkthrough" }).click();
  await expect(trigger).toBeFocused();
});
test("tablet layout presents the full hero and purpose composition", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".heroVisual img")).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: info.outputPath("tablet.png") });
  await page.locator("#about").scrollIntoViewIfNeeded();
  await page.waitForTimeout(750);
  await page.screenshot({ path: info.outputPath("purpose-tablet.png") });
});
test.describe("server-rendered landing content", () => {
  test.use({ javaScriptEnabled: false });
  test("headlines, timeline and sample figures are readable without hydration", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Access Farm Equipment/ }),
    ).toBeVisible();
    await expect(page.locator(".timeline")).toHaveCSS("opacity", "1");
    await expect(page.getByText("₹1,80,000")).toBeVisible();
    await expect(page.getByRole("link", { name: "Water Pumps" })).toBeVisible();
    await page.locator("summary").filter({ hasText: "What is FarmEquip?" }).click();
    await expect(page.locator("details[open] p")).toContainText("local equipment owners");
  });
});
