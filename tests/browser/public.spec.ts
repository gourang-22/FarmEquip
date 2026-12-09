import { test, expect } from "@playwright/test";
test("desktop directory and category handoff", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1700);
  await page.screenshot({ path: info.outputPath("desktop.png") });
  await page.getByRole("link", { name: "Rent Equipment", exact: true }).click();
  await expect(page).toHaveURL(/#equipment/);
  await page.getByRole("button", { name: "View all categories" }).click();
  await expect(page.locator(".equipmentCard")).toHaveCount(6);
  await page
    .getByRole("link", { name: /Water Pumps on agricultural land/ })
    .click();
  await expect(page).toHaveURL(/category=water-pumps/);
  await expect(page.getByText(/Selected equipment/)).toBeVisible();
  await page.getByRole("button", { name: "Explore as Farmer" }).click();
  await expect(page.getByText("Selected category · Water Pumps")).toBeVisible();
});
test("walkthrough, focus restoration, both journeys and FAQ", async ({
  page,
}) => {
  await page.goto("/#how");
  const start = page.getByRole("button", { name: "Start walkthrough" });
  await start.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(dialog.getByText("Step 2 of 5")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.getByText("Step 1 of 5")).toBeVisible();
  await dialog.getByRole("button", { name: "Equipment Owner" }).click();
  await expect(
    dialog.getByRole("heading", { name: "Create an equipment listing" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(start).toBeFocused();
  await page
    .getByRole("button", { name: "How does booking confirmation work?" })
    .click();
  await expect(page.getByText(/A rental request needs/)).toBeVisible();
});
test("mobile menu, layout and reduced motion", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath("mobile.png") });
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("navigation", { name: "Mobile" })
    .getByRole("link", { name: "How It Works" })
    .click();
  await expect(page).toHaveURL(/#how/);
  await expect(page.getByRole("navigation", { name: "Mobile" })).toHaveCount(0);
  await page.locator(".impact").scrollIntoViewIfNeeded();
  await expect(page.getByText("₹1,80,000")).toBeVisible();
});
for (const role of ["farmer", "owner"])
  test(
    role + " role protection, demo persistence and logout",
    async ({ page }) => {
      await page.goto("/" + role + "/dashboard");
      await expect(page).toHaveURL(/login/);
      await page
        .getByRole("button", {
          name:
            "Explore as " + (role === "owner" ? "Equipment Owner" : "Farmer"),
        })
        .click();
      await expect(page).toHaveURL(new RegExp(role + "/dashboard"));
      await page.reload();
      await expect(page.getByText(/Demo session/)).toBeVisible();
      await page.goto(
        "/" + (role === "farmer" ? "owner" : "farmer") + "/dashboard",
      );
      await expect(page).toHaveURL(new RegExp(role + "/dashboard"));
      await page.getByRole("button", { name: "Sign out" }).click();
      await expect(page).toHaveURL("/");
      await page.goto("/" + role + "/dashboard");
      await expect(page).toHaveURL(/login/);
    },
  );
test("registration validation and reset entry", async ({ page }) => {
  await page.goto("/register?role=owner");
  await expect(
    page.getByRole("radio", { name: "Equipment Owner" }),
  ).toBeChecked();
  await page.getByLabel("Full name").fill("Example Owner");
  await page.getByLabel("Email address").fill("sample@example.test");
  await page.locator("input[name=password]").fill("a-password");
  await page.locator("input[name=confirm]").fill("different");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Your passwords must match." }),
  ).toBeVisible();
  await page.goto("/login");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.locator("input[name=password]")).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/forgot/);
  await page.goto("/reset");
  await expect(page).toHaveURL(/forgot/);
});
test("demo entry banner appears above login and register forms within desktop viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    const demo = page.locator(".authDemo");
    const heading = demo.getByRole("heading", {
      name: "Experience FarmEquip — No account required",
    });
    const subtitle = demo.getByText(
      "Explore a fully populated demo workspace with realistic equipment, bookings and analytics.",
    );
    const farmerBtn = demo.getByRole("button", { name: "Explore as Farmer" });
    const ownerBtn = demo.getByRole("button", {
      name: "Explore as Equipment Owner",
    });
    await expect(heading).toBeVisible();
    await expect(subtitle).toBeVisible();
    await expect(farmerBtn).toBeVisible();
    await expect(ownerBtn).toBeVisible();
    const demoBox = await demo.boundingBox();
    const formBox = await page.locator(".formStack").boundingBox();
    expect(demoBox).not.toBeNull();
    expect(formBox).not.toBeNull();
    expect(demoBox!.y + demoBox!.height).toBeLessThanOrEqual(formBox!.y);
    expect(demoBox!.y + demoBox!.height).toBeLessThanOrEqual(720);
  }
});
