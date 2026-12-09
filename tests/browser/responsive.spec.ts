import { test, expect } from "@playwright/test";
test("public layout fits phone, tablet and laptop widths", async ({ page }) => {
  for (const width of [320, 650, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    const menu = page.getByRole("button", { name: "Open menu" });
    if (await menu.isVisible()) await menu.click();
    await expect(
      page
        .getByRole("navigation", { name: width <= 990 ? "Mobile" : "Main" })
        .getByRole("link", { name: "About", exact: true }),
    ).toBeVisible();
  }
});
test("walkthrough reaches completion using keyboard", async ({ page }) => {
  await page.goto("/#how");
  await page.getByRole("button", { name: "Start walkthrough" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Previous" })).toBeDisabled();
  for (let step = 2; step <= 5; step++) {
    await page.keyboard.press("ArrowRight");
    await expect(dialog.getByText("Step " + step + " of 5")).toBeVisible();
  }
  await dialog.getByRole("button", { name: "Finish" }).click();
  await expect(dialog).not.toBeVisible();
});
