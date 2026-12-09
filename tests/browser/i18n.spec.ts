import { test, expect } from "@playwright/test";

test("language selector persists across reload, auth, and mobile layout without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");

  // Switch to Hindi on landing page (header selector)
  const select = page.getByRole("banner").getByLabel("Language");
  await select.selectOption("hi");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(
    page.getByRole("button", { name: "किसान के रूप में देखें" }),
  ).toBeVisible();

  // Persists across page reload
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(
    page.getByRole("button", { name: "किसान के रूप में देखें" }),
  ).toBeVisible();

  // Desktop zero horizontal overflow
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  // Switch to Marathi and check mobile layout + navigation to /login
  await page.getByRole("banner").locator(".language select").selectOption("mr");
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");
  await expect(
    page.getByRole("heading", { name: "पुन्हा स्वागत आहे." }),
  ).toBeVisible();
});

test("farmer and owner demo portals synchronize language and preserve user listings", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");

  // Start in Marathi
  await page.getByRole("banner").locator(".language select").selectOption("mr");
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");

  await page.getByRole("button", { name: "शेतकरी म्हणून पहा" }).click();
  await page.waitForURL(/\/farmer/, { timeout: 30000 });
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");
  const farmerSide = page.locator(".farmSide");
  await expect(farmerSide.getByRole("link", { name: "अवजारे पहा" })).toBeVisible({
    timeout: 30000,
  });

  // User-generated equipment names stay intact (untranslated)
  await farmerSide.getByRole("link", { name: "अवजारे पहा" }).click();
  await expect(page.locator(".machine").first()).toContainText(/[A-Za-z]/, {
    timeout: 20000,
  });

  // Persist Marathi after reload in farmer portal
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");
  await expect(
    farmerSide.getByRole("link", { name: "माझ्या बुकिंग" }),
  ).toBeVisible({ timeout: 20000 });

  // Switch role to Owner and change language to Hindi inside Owner topbar
  await page.getByRole("button", { name: "मालक डेमोवर जा" }).click();
  await page.waitForURL(/\/owner/, { timeout: 30000 });
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");

  const ownerSide = page.locator(".farmSide");
  await page.locator(".farmTop .language select").selectOption("hi");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(ownerSide.getByRole("link", { name: "उपकरण जोड़ें" })).toBeVisible({
    timeout: 20000,
  });

  // Persist Hindi across reload in owner portal
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(
    ownerSide.getByRole("link", { name: "किराया अनुरोध" }),
  ).toBeVisible({ timeout: 20000 });

  // Reset back to English cleanly
  await page.locator(".farmTop .language select").selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    ownerSide.getByRole("link", { name: "Rental requests" }),
  ).toBeVisible({ timeout: 20000 });
});
