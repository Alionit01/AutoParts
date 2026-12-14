import assert from "node:assert/strict";
import { expect, test } from "@playwright/test";

test("landing, keyboard navigation and API status", async ({ page }) => {
  await page.goto("/");

  const heading = page.getByRole("heading", { level: 1 });
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  const fitmentLink = navigation.getByRole("link", { name: "Vehicle fitment" });
  const artwork = page.getByRole("img", { name: /ventilated brake rotor/ });
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  const fitment = page.getByRole("heading", { name: "Vehicle fitment" });

  await expect(heading).toHaveText("Find parts for your vehicle");
  await expect(fitmentLink).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(artwork).toBeVisible();
  await expect
    .poll(() =>
      artwork.evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(page.getByRole("status")).toHaveText(
    "API and database connected",
  );

  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  expect(hasOverflow).toBe(false);

  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  await fitmentLink.click();
  await expect(page).toHaveURL(/#fitment$/);
  await expect(fitment).toBeInViewport();

  const docsLink = page.getByRole("link", { name: "Open Swagger UI" });
  const swaggerUrl = await docsLink.getAttribute("href");
  assert.ok(swaggerUrl);
  const swagger = await page.request.get(swaggerUrl);
  expect(swagger.ok()).toBe(true);
  expect(await swagger.text()).toContain("Swagger UI");
});
